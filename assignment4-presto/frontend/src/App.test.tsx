import { fireEvent, render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

type Presentation = {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  slides: Array<{ id: string; elements: unknown[] }>;
};

type UserRecord = {
  email: string;
  password: string;
  name: string;
  presentations: Presentation[];
};

function createApiMock() {
  const users = new Map<string, UserRecord>();
  const tokens = new Map<string, string>();

  const unauthorized = () => new Response(JSON.stringify({ error: 'Authentication required' }), { status: 401 });
  const badRequest = (msg: string) => new Response(JSON.stringify({ error: msg }), { status: 400 });
  const ok = (payload: unknown) => new Response(JSON.stringify(payload), { status: 200 });

  return vi.fn(async (input: string | URL, init?: { method?: string; body?: string; headers?: unknown }) => {
    const url = typeof input === 'string' ? input : input.toString();
    const path = new URL(url).pathname;
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(init.body as string) as Record<string, unknown> : {};
    const rawHeaders = init?.headers;
    let auth: string | undefined;
    if (rawHeaders instanceof Headers) {
      auth = rawHeaders.get('Authorization') || rawHeaders.get('authorization') || undefined;
    } else if (Array.isArray(rawHeaders)) {
      const pair = rawHeaders.find(([key]) => key.toLowerCase() === 'authorization');
      auth = pair?.[1];
    } else {
      const headersObj = rawHeaders as Record<string, string> | undefined;
      auth = headersObj?.Authorization || headersObj?.authorization;
    }
    const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
    const userEmail = token ? tokens.get(token) : null;

    if (path === '/admin/auth/register' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const name = String(body.name || '').trim();
      if (!email || !password || !name) return badRequest('Please provide email, password, and name.');
      if (users.has(email)) return badRequest('Email is already registered');
      users.set(email, { email, password, name, presentations: [] });
      const newToken = `token-${Math.random().toString(36).slice(2)}`;
      tokens.set(newToken, email);
      return ok({ token: newToken });
    }

    if (path === '/admin/auth/login' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = users.get(email);
      if (!user || user.password !== password) return badRequest('Invalid email or password');
      const newToken = `token-${Math.random().toString(36).slice(2)}`;
      tokens.set(newToken, email);
      return ok({ token: newToken });
    }

    if (path === '/admin/auth/logout' && method === 'POST') {
      if (!userEmail || !token) return unauthorized();
      tokens.delete(token);
      return ok({});
    }

    if (path === '/store' && method === 'GET') {
      if (!userEmail) return unauthorized();
      return ok({ presentations: users.get(userEmail)?.presentations ?? [] });
    }

    if (path === '/store' && method === 'PUT') {
      if (!userEmail) return unauthorized();
      const user = users.get(userEmail);
      if (!user) return unauthorized();
      const store = body.store as { presentations?: Presentation[] } | undefined;
      user.presentations = Array.isArray(store?.presentations) ? store.presentations : [];
      return ok({});
    }

    return new Response(JSON.stringify({ error: `Unhandled route: ${method} ${path}` }), { status: 404 });
  });
}

describe('Presto UI flows', () => {
  let uuidCounter = 0;

  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.restoreAllMocks();
    vi.stubGlobal('fetch', createApiMock());
    uuidCounter = 0;
    vi.stubGlobal('crypto', {
      randomUUID: () => `id-${++uuidCounter}`,
    });
  });

  it('happy path: register, manage presentation, logout, login', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('link', { name: 'Go to Register' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Alex' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@test.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    await screen.findByText('Dashboard');

    fireEvent.click(screen.getByRole('button', { name: 'New presentation' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Demo Deck' } });
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'deck description' } });
    fireEvent.change(screen.getByLabelText('Thumbnail URL (optional)'), { target: { value: 'https://img.test/thumb.png' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await screen.findByText('Demo Deck');
    fireEvent.click(screen.getByText('Demo Deck'));

    await screen.findByRole('button', { name: 'Delete Presentation' });

    fireEvent.click(screen.getByRole('button', { name: 'Add Slide' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Slide' }));

    fireEvent.click(screen.getByRole('button', { name: 'Edit Thumbnail' }));
    fireEvent.change(screen.getByLabelText('Thumbnail URL'), { target: { value: 'https://img.test/new-thumb.png' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    fireEvent.click(screen.getByLabelText('edit presentation title'));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Updated Deck' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    await screen.findByText('Updated Deck');

    fireEvent.click(screen.getByRole('button', { name: 'Delete Presentation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    await screen.findByText('Dashboard');

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    await screen.findByText('Welcome to Presto');

    fireEvent.click(screen.getByRole('link', { name: 'Go to Login' }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@test.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    await screen.findByText('Dashboard');
  });

  it('alternative path: create/edit/delete text element on slide', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('link', { name: 'Go to Register' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Case2' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'case2@test.dev' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));

    await screen.findByText('Dashboard');
    fireEvent.click(screen.getByRole('button', { name: 'New presentation' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Text Deck' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await screen.findByText('Text Deck');
    fireEvent.click(screen.getByText('Text Deck'));

    await screen.findByText('Slide 1');
    fireEvent.click(screen.getByRole('button', { name: 'Add Text' }));
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'hello world' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    const textNode = await screen.findByText('hello world');
    fireEvent.doubleClick(textNode);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Text'), { target: { value: 'updated text' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    await screen.findByText('updated text');

    const renderedTextNode = screen.getAllByText('updated text').find((node) => node.tagName.toLowerCase() === 'div');
    expect(renderedTextNode).toBeTruthy();
    fireEvent.contextMenu(renderedTextNode as HTMLElement);
    await waitFor(() => {
      expect(screen.queryByText('updated text')).toBeNull();
    });
  });
});
