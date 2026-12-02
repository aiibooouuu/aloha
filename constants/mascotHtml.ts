/**
 * Local HTML used by MascotAvatar.
 *
 * IMPORTANT:
 *
 * This file intentionally contains everything needed by the
 * temporary mascot. There is no remote URL and no network request.
 *
 * Later, when the real avatar is exported from the avatar studio,
 * the artwork / avatar engine inside this HTML can be replaced.
 *
 * DO NOT remove or change the READY / SET_EXPRESSION bridge
 * unless MascotAvatar.tsx is updated at the same time.
 */

export const MASCOT_HTML = `
<!DOCTYPE html>

<html>
<head>
    <meta
    name="viewport"
    content="width=device-width,
            initial-scale=1,
            maximum-scale=1,
            user-scalable=no"
    />

    <meta
    name="color-scheme"
    content="dark"
    />

    <style>
    /*
    * ----------------------------------------------------
    * PAGE RESET
    * ----------------------------------------------------
    *
    * The HTML document itself must be transparent.
    *
    * This is especially important on Android WebView.
    */

    html,
    body,
    #root {
        margin: 0;
        padding: 0;

        width: 100%;
        height: 100%;

        background: transparent;

        overflow: hidden;
    }

    /*
    * Root centers the mascot.
    */

    #root {
        display: flex;

        align-items: center;
        justify-content: center;
    }

    /*
    * The SVG scales with the RN WebView container.
    */

    svg {
        width: 88%;
        height: 88%;

        display: block;
    }

    /*
    * ----------------------------------------------------
    * BLINK ANIMATION
    * ----------------------------------------------------
    */

    .eye {
        transform-box: fill-box;
        transform-origin: center;

        animation:
        blink 4.5s ease-in-out infinite;
    }

    @keyframes blink {
        /*
        * Normal eye.
        */

        0%,
        92%,
        100% {
        transform: scaleY(1);
        }

        /*
        * Closed eye.
        */

        96% {
        transform: scaleY(0.08);
        }
    }
    </style>
</head>

<body>
    <div id="root">

    <!--
        ----------------------------------------------------
        TEMPORARY MASCOT
        ----------------------------------------------------

        This is intentionally simple.

        It exists so we can test:

        React Native
            ↓
        WebView
            ↓
        HTML / JavaScript
            ↓
        expression changes

        before bringing in the real avatar package.
    -->

    <svg
        viewBox="0 0 200 200"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Aloha mascot"
    >

        <!-- Face -->

        <circle
        cx="100"
        cy="100"
        r="80"
        fill="#F8F0EC"
        />

        <!-- Left eye -->

        <ellipse
        class="eye"
        cx="72"
        cy="95"
        rx="10"
        ry="14"
        fill="#0F0A14"
        />

        <!-- Right eye -->

        <ellipse
        class="eye"
        cx="128"
        cy="95"
        rx="10"
        ry="14"
        fill="#0F0A14"
        />

        <!--
        Mouth

        The path is deliberately given an ID because the
        JavaScript expression system changes its shape.
        -->

        <path
        id="mouth"
        d="M 75 130 Q 100 145 125 130"
        stroke="#0F0A14"
        stroke-width="6"
        fill="none"
        stroke-linecap="round"
        />

    </svg>
    </div>

    <script>
    /*
    * ====================================================
    * AVATAR BRIDGE
    * ====================================================
    *
    * KEEP THIS INTERFACE STABLE.
    *
    * React Native communicates with this HTML using:
    *
    *     postMessage()
    *
    * React Native sends:
    *
    * {
    *   type: 'SET_EXPRESSION',
    *   expression: 'happy'
    * }
    *
    * This document sends:
    *
    * {
    *   type: 'READY'
    * }
    *
    * once the avatar is ready.
    *
    * ====================================================
    */

    /*
    * Reference to the mouth SVG path.
    */

    var mouth =
        document.getElementById('mouth');


    /*
    * ----------------------------------------------------
    * EXPRESSIONS
    * ----------------------------------------------------
    *
    * These are the first three expressions.
    *
    * The real avatar can eventually have many more:
    *
    * neutral
    * happy
    * sad
    * excited
    * surprised
    * thinking
    * worried
    * etc.
    */

    var expressions = {

        /*
        * Neutral
        */

        neutral:
        "M 75 130 Q 100 145 125 130",

        /*
        * Happy
        */

        happy:
        "M 70 125 Q 100 155 130 125",

        /*
        * Sad
        */

        sad:
        "M 75 140 Q 100 122 125 140"
    };


    /*
    * ----------------------------------------------------
    * APPLY EXPRESSION
    * ----------------------------------------------------
    */

    function applyExpression(name) {

        /*
        * Only use expressions that actually exist.
        *
        * This prevents an invalid message from destroying
        * the current expression.
        */

        if (
        expressions[name] &&
        mouth
        ) {
        mouth.setAttribute(
            'd',
            expressions[name]
        );
        }
    }


    /*
    * ----------------------------------------------------
    * INCOMING MESSAGE HANDLER
    * ----------------------------------------------------
    *
    * Supports both:
    *
    * Android WebView
    * iOS WKWebView
    *
    * depending on which message event is exposed.
    */

    function handleIncoming(event) {

        try {

        var data =
            JSON.parse(event.data);


        /*
        * React Native -> WebView
        */

        if (
            data.type ===
            'SET_EXPRESSION'
        ) {

            applyExpression(
            data.expression
            );
        }

        } catch (error) {

        /*
        * Ignore malformed messages.
        *
        * The avatar should remain alive even if some
        * unrelated data reaches the WebView.
        */

        }
    }


    /*
    * Android WebView message event.
    */

    document.addEventListener(
        'message',
        handleIncoming
    );


    /*
    * iOS WKWebView / browser-style message event.
    */

    window.addEventListener(
        'message',
        handleIncoming
    );


    /*
    * ----------------------------------------------------
    * READY HANDSHAKE
    * ----------------------------------------------------
    *
    * This is VERY important.
    *
    * MascotAvatar.tsx must not blindly send an expression
    * immediately after creating the WebView.
    *
    * Instead:
    *
    * WebView starts
    *       ↓
    * HTML initializes
    *       ↓
    * event listeners are registered
    *       ↓
    * READY is sent
    *       ↓
    * React Native receives READY
    *       ↓
    * React Native sends SET_EXPRESSION
    *
    * This prevents the first expression message from
    * being lost during WebView startup.
    */

    if (
        window.ReactNativeWebView
    ) {

        window.ReactNativeWebView.postMessage(
        JSON.stringify({
            type: 'READY'
        })
        );
    }

    /*
    * ====================================================
    * END AVATAR BRIDGE
    * ====================================================
    */
    </script>
</body>
</html>
`;