const status = document.querySelector('#access-status');
const signIn = document.querySelector('#sign-in');
const workspace = document.querySelector('#open-workspace');
const state = new URL(location.href).searchParams.get('auth');

async function initialize() {
  try {
    const response = await fetch('/api/config');
    const config = response.ok ? await response.json() : {};
    if (!config.authentication) {
      status.textContent = 'The workspace is awaiting account setup.';
      return;
    }
    const profile = await fetch('/api/me');
    if (profile.ok) {
      workspace.hidden = false;
      status.textContent = 'Your workspace is ready.';
    } else {
      signIn.hidden = false;
      status.textContent = state === 'error'
        ? 'Sign-in did not complete. Please try again using a provider account with a verified email.'
        : 'A free account is required to open the workspace.';
    }
  } catch {
    status.textContent = 'Account access is temporarily unavailable.';
  }
}
initialize();
