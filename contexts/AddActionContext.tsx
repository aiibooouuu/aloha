import React, {
createContext,
useCallback,
useContext,
useRef,
useState,
} from 'react';
import { useFocusEffect } from 'expo-router/react-navigation';

// ---------------------------------------------------------------------------
// Global "+" action registry.
//
// The capsule tab bar's center + button is screen-agnostic — it doesn't
// know or care whether it's sitting under Home, Friends, or Settings. Each
// screen instead registers what its own "+" should do while it's the
// focused tab, and clears that registration when it loses focus. The tab
// bar just calls whatever is currently registered (or renders disabled if
// nothing is).
// ---------------------------------------------------------------------------

type AddAction = (() => void) | null;

type AddActionContextValue = {
registerAddAction: (action: AddAction) => void;
triggerAddAction: () => void;
hasAddAction: boolean;
};

const AddActionContext = createContext<AddActionContextValue | null>(null);

export function AddActionProvider({ children }: { children: React.ReactNode }) {
const actionRef = useRef<AddAction>(null);
const [hasAddAction, setHasAddAction] = useState(false);

const registerAddAction = useCallback((action: AddAction) => {
    actionRef.current = action;
    setHasAddAction(action !== null);
}, []);

const triggerAddAction = useCallback(() => {
    actionRef.current?.();
}, []);

return (
    <AddActionContext.Provider
    value={{ registerAddAction, triggerAddAction, hasAddAction }}
    >
    {children}
    </AddActionContext.Provider>
);
}

// Used by the tab bar to invoke the currently-registered action and to
// know whether it should render the + button as active or disabled.
export function useAddAction() {
const context = useContext(AddActionContext);

if (!context) {
    throw new Error('useAddAction must be used within an AddActionProvider');
}

return context;
}

// Used by individual screens. Registers `action` as the global +
// button's behavior only while this screen is the focused tab, and
// automatically clears it on blur so the previous screen's action
// doesn't linger and fire on the wrong screen.
//
// Pass `null` (or omit entirely by not calling this hook) for screens
// that have no + action — the tab bar will render the button disabled.
export function useRegisterAddAction(action: AddAction) {
const { registerAddAction } = useAddAction();

useFocusEffect(
    useCallback(() => {
    registerAddAction(action);
    return () => registerAddAction(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [registerAddAction, action]),
);
}