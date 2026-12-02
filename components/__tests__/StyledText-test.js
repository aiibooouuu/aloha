import React from 'react';
import renderer from 'react-test-renderer';

import StyledText from '../StyledText';

describe('StyledText', () => {
  it('renders body text by default', () => {
    const tree = renderer.create(
      <StyledText>Hello Aloha</StyledText>,
    ).toJSON();

    expect(tree).toBeTruthy();
  });

  it('renders heading text', () => {
    const tree = renderer.create(
      <StyledText type="heading">
        Hello Aloha
      </StyledText>,
    ).toJSON();

    expect(tree).toBeTruthy();
  });

  it('renders link text', () => {
    const tree = renderer.create(
      <StyledText type="link">
        Open
      </StyledText>,
    ).toJSON();

    expect(tree).toBeTruthy();
  });
});