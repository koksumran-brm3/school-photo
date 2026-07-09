import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/lib/firebase-client', () => ({
  auth: {},
  db: {},
}));

import LoginButton from '../LoginButton';

describe('LoginButton', () => {
  it('renders login button with Thai text', () => {
    render(<LoginButton />);
    expect(screen.getByText('เข้าสู่ระบบด้วย Google')).toBeDefined();
  });
});
