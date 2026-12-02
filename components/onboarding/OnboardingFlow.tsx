
import React, { useState } from 'react';

import ProfileOnboarding from '@/components/ProfileOnboarding';
import IntroSlides from './IntroSlides';
import AccountChoice from './AccountChoice';
import RestoreAccount from './RestoreAccount';

type OnboardingFlowProps = {
  onFinish: () => void;
};

type OnboardingStage =
  | 'welcome'
  | 'account-choice'
  | 'profile'
  | 'restore';

export default function OnboardingFlow({
  onFinish,
}: OnboardingFlowProps) {
  const [stage, setStage] = useState<OnboardingStage>('welcome');

  if (stage === 'welcome') {
    return (
      <IntroSlides
        onDone={() => setStage('account-choice')}
      />
    );
  }

  if (stage === 'account-choice') {
    return (
      <AccountChoice
        onCreateAccount={() => setStage('profile')}
        onRestoreAccount={() => setStage('restore')}
      />
    );
  }

  if (stage === 'profile') {
    return <ProfileOnboarding onComplete={onFinish} />;
  }

  return (
    <RestoreAccount
      onBack={() => setStage('account-choice')}
      onComplete={onFinish}
    />
  );
}
