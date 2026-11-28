const PORTAL_TOKEN_KEY = 'nyaya_auth_portal_token';
let defaultNyayaAppUrl = 'http://localhost:5173';

function showAlert(id, message, type = 'error') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.className = `alert visible ${type === 'success' ? 'alert-success' : 'alert-error'}`;
}

function hideAlert(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = 'alert';
}

function isSafeLocalRedirect(urlString) {
  try {
    const parsed = new URL(urlString);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    );
  } catch {
    return false;
  }
}

async function resolveRedirectTarget() {
  try {
    const res = await fetch('/api/auth/config');
    if (res.ok) {
      const cfg = await res.json();
      if (cfg.nyaya_app_url) {
        defaultNyayaAppUrl = cfg.nyaya_app_url;
      }
    }
  } catch {
    // Use default fallback URL
  }

  const params = new URLSearchParams(window.location.search);
  const requested = params.get('redirect');
  if (requested && isSafeLocalRedirect(requested)) {
    return requested;
  }
  return defaultNyayaAppUrl;
}

function redirectToNyayaApp(targetBaseUrl, token) {
  const url = new URL(targetBaseUrl);
  url.searchParams.set('auth_token', token);
  window.location.href = url.toString();
}

function setupPasswordToggles() {
  document.querySelectorAll('.toggle-pw').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-target');
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';
      btn.textContent = isPassword ? 'Hide' : 'Show';
    });
  });
}

async function initLoginPage() {
  setupPasswordToggles();
  const redirectTarget = await resolveRedirectTarget();

  // Preserve ?redirect= when switching to Register page
  const registerLink = document.getElementById('register-link');
  if (registerLink) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('redirect')) {
      registerLink.href = `/register?redirect=${encodeURIComponent(params.get('redirect'))}`;
    }
  }

  const demoBtn = document.getElementById('fill-demo-btn');
  if (demoBtn) {
    demoBtn.addEventListener('click', () => {
      document.getElementById('identifier').value = 'advocate@nyaya.ai';
      document.getElementById('password').value = 'Courtroom@123';
    });
  }

  const form = document.getElementById('login-form');
  const submitBtn = document.getElementById('login-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('login-alert');

    const identifier = document.getElementById('identifier').value.trim();
    const password = document.getElementById('password').value;

    if (!identifier || !password) {
      showAlert('login-alert', 'Please enter both your email/username and password.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying Credentials...';

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        showAlert('login-alert', data.detail || 'Login failed.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enter Courtroom';
        return;
      }

      localStorage.setItem(PORTAL_TOKEN_KEY, data.token);
      showAlert(
        'login-alert',
        `Authenticated as ${data.user.full_name}. Entering NYAYA AI...`,
        'success'
      );

      setTimeout(() => {
        redirectToNyayaApp(redirectTarget, data.token);
      }, 500);
    } catch {
      showAlert('login-alert', 'Unable to reach Auth Server. Please verify server.py is running.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Enter Courtroom';
    }
  });
}

async function initRegisterPage() {
  setupPasswordToggles();
  const redirectTarget = await resolveRedirectTarget();

  const loginLink = document.getElementById('login-link');
  if (loginLink) {
    const params = new URLSearchParams(window.location.search);
    if (params.get('redirect')) {
      loginLink.href = `/login?redirect=${encodeURIComponent(params.get('redirect'))}`;
    }
  }

  const form = document.getElementById('register-form');
  const submitBtn = document.getElementById('register-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('register-alert');

    const full_name = document.getElementById('full_name').value.trim();
    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const role = document.getElementById('role').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;

    if (password !== confirmPassword) {
      showAlert('register-alert', 'Passwords do not match.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating Advocate Record...';

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name, username, email, role, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        showAlert('register-alert', data.detail || 'Registration failed.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account & Enter';
        return;
      }

      localStorage.setItem(PORTAL_TOKEN_KEY, data.token);
      showAlert(
        'register-alert',
        `Account created for ${data.user.full_name}. Redirecting to NYAYA AI...`,
        'success'
      );

      setTimeout(() => {
        redirectToNyayaApp(redirectTarget, data.token);
      }, 600);
    } catch {
      showAlert('register-alert', 'Unable to reach Auth Server. Please verify server.py is running.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account & Enter';
    }
  });
}

async function initLogoutPage() {
  const statusEl = document.getElementById('logout-status');
  const detailEl = document.getElementById('logout-detail');
  const params = new URLSearchParams(window.location.search);
  const redirectParam = params.get('redirect');
  const token = params.get('token') || localStorage.getItem(PORTAL_TOKEN_KEY) || '';

  const loginBtn = document.getElementById('back-to-login');
  if (loginBtn && redirectParam) {
    loginBtn.href = `/login?redirect=${encodeURIComponent(redirectParam)}`;
  }

  try {
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ token }),
      });
    }
  } catch {
    // Still clear client-side state even if request fails
  } finally {
    localStorage.removeItem(PORTAL_TOKEN_KEY);
    // Strip token from browser URL bar
    if (window.location.search) {
      const cleanUrl = redirectParam
        ? `${window.location.pathname}?redirect=${encodeURIComponent(redirectParam)}`
        : window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }

  if (statusEl) statusEl.textContent = 'Court Adjourned';
  if (detailEl) {
    detailEl.textContent =
      'Your advocate session has been securely terminated from the NYAYA AI database.';
  }
}

window.NyayaAuthPortal = {
  initLoginPage,
  initRegisterPage,
  initLogoutPage,
};
