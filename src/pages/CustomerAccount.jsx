import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Leaf, LockKeyhole, LogIn, Mail, UserRound, UserRoundPlus } from 'lucide-react';
import { completeCustomerPasswordReset, getCustomerSession, loginCustomer, registerCustomer, requestCustomerPasswordReset } from '../services/customerAccount.js';
import { getOrder, readOrderAccess } from '../services/orders.js';
import '../styles/customer-account.css';

const supportEmail = 'nssoansindianfarm.masala@gmail.com';

function AccountField({ name, label, kind, value, onChange, autoComplete, minLength = undefined, readOnly = false }) {
  const [visible, setVisible] = useState(false);
  const secret = kind === 'password';
  return (
    <div className="customer-account-field">
      <label className="sr-only" htmlFor={name}>{label}</label>
      <span className={secret ? 'customer-account-lock' : 'customer-account-mail'} aria-hidden="true">
        {secret ? <LockKeyhole /> : <Mail />}
      </span>
      <input
        id={name}
        name={name}
        type={secret && visible ? 'text' : kind}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        autoCapitalize="none"
        spellCheck={false}
        minLength={minLength}
        maxLength={secret ? 72 : 254}
        readOnly={readOnly}
        required
      />
      {secret && (
        <button
          type="button"
          className="customer-account-password-toggle"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}

export default function CustomerAccount() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const orderNumber = searchParams.get('order');
  const requestedPage = searchParams.get('next');
  const returnPage = requestedPage === 'checkout' || requestedPage === 'cart' ? requestedPage : null;
  const next = returnPage ? `/${returnPage}` : '/my-orders';
  const returnQuery = returnPage ? `?next=${returnPage}` : '';
  const loginPath = `/account${returnQuery}`;
  const registerPath = `/register${returnQuery}`;
  const resetToken = new URLSearchParams(location.hash.slice(1)).get('reset');
  const recovering = searchParams.get('mode') === 'forgot';
  const registering = Boolean(orderNumber) || location.pathname === '/register';
  const mode = resetToken ? 'reset' : recovering ? 'recovery' : registering ? 'register' : 'login';
  const creatingPassword = mode === 'register' || mode === 'reset';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [checking, setChecking] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verifiedOrder, setVerifiedOrder] = useState(null);

  useEffect(() => {
    if (resetToken) {
      setChecking(false);
      return undefined;
    }
    let active = true;
    setChecking(true);
    setVerifiedOrder(null);
    getCustomerSession()
      .then(async (session) => {
        if (!active) return;
        if (session.authenticated) {
          navigate(next, { replace: true });
          return;
        }
        if (orderNumber) {
          const accessToken = readOrderAccess(orderNumber);
          if (!accessToken) throw new Error('Open your order confirmation in the browser where you placed the order to create an account.');
          const order = await getOrder(orderNumber, accessToken);
          if (!order.canCreateAccount) throw new Error('This order is no longer available for account creation.');
          if (active) {
            setVerifiedOrder(order);
            setEmail(order.email || '');
          }
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, [navigate, next, orderNumber, resetToken]);

  useEffect(() => {
    setPassword('');
    setConfirmation('');
    setError('');
    setNotice('');
  }, [mode]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (mode !== 'recovery' && new TextEncoder().encode(password).length > 72) {
      setError('Choose a password of at most 72 UTF-8 bytes.');
      return;
    }
    if (creatingPassword && password !== confirmation) {
      setError('The passwords don’t match.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'recovery') {
        await requestCustomerPasswordReset(email);
        setNotice('If an account uses that address, you’ll receive a password reset link.');
        return;
      }
      if (mode === 'reset') {
        await completeCustomerPasswordReset(resetToken, password);
        navigate(loginPath, { replace: true, state: { passwordUpdated: true } });
        return;
      }
      if (mode === 'register') {
        const order = verifiedOrder ? { orderNumber, accessToken: readOrderAccess(orderNumber) } : undefined;
        await registerCustomer(email, password, order);
      } else {
        await loginCustomer(email, password, rememberMe);
      }
      navigate(next, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const title = {
    login: 'Welcome back', register: 'Create your account',
    recovery: 'Forgot your password?', reset: 'Set a new password'
  }[mode];
  const buttonText = {
    login: 'Sign In', register: 'Create Account', recovery: 'Send Reset Link', reset: 'Save Password'
  }[mode];
  const noticeText = notice || (location.state?.passwordUpdated && mode === 'login' ? 'Password updated. Sign in with your new password.' : '');

  return (
    <main className="customer-account-page">
      <div className={`customer-account-scene customer-account-scene--${mode}`}>
        <div className="customer-account-art" aria-hidden="true">
          {mode !== 'login' && (
            <div className="customer-account-art-message">
              <span>{mode === 'register' ? 'Join the Farm!' : 'Welcome Back!'}</span>
              <p>{mode === 'register' ? 'Create your NS SOANS INDIAN FARM account' : 'Get back to your NS SOANS INDIAN FARM account'}</p>
            </div>
          )}
        </div>
        <Link to="/" className="customer-account-home">
          <span aria-hidden="true">←</span> Back to Home
        </Link>
        <section className="customer-account-panel" aria-labelledby="customer-account-heading">
          <h1 id="customer-account-heading" className={mode === 'login' || mode === 'register' ? 'sr-only' : 'customer-account-heading'}>{title}</h1>
          {(mode === 'login' || mode === 'register') && (
            <nav className="customer-account-tabs" aria-label="Customer account">
              {orderNumber ? (
                <Link className="customer-account-tab current" to={location.pathname + location.search} aria-current="page">
                  <UserRoundPlus aria-hidden="true" /> Create Account
                </Link>
              ) : (
                <>
                  <Link className={`customer-account-tab${mode === 'login' ? ' current' : ''}`} to={loginPath} aria-current={mode === 'login' ? 'page' : undefined}>
                    <UserRound aria-hidden="true" /> Login
                  </Link>
                  <Link className={`customer-account-tab${mode === 'register' ? ' current' : ''}`} to={registerPath} aria-current={mode === 'register' ? 'page' : undefined}>
                    <UserRoundPlus aria-hidden="true" /> Register
                  </Link>
                </>
              )}
            </nav>
          )}

          {orderNumber && !verifiedOrder ? (
            <p className={`customer-account-feedback${error ? ' error' : ''}`} role={error ? 'alert' : 'status'}>{error || 'Checking your order…'}</p>
          ) : (
            <form className="customer-account-form" onSubmit={handleSubmit} aria-busy={submitting}>
              {verifiedOrder && <p className="customer-account-order-note">Add order {verifiedOrder.orderNumber} to your account.</p>}
              {mode === 'recovery' && <p>Enter your account email to receive a password reset link.</p>}
              <div className="customer-account-fields">
                {mode !== 'reset' && (
                  <AccountField name="email" label="Email address" kind="email" value={email} onChange={setEmail}
                    autoComplete={mode === 'login' ? 'username' : 'email'} readOnly={Boolean(verifiedOrder?.email)} />
                )}
                {mode !== 'recovery' && (
                  <AccountField key={mode} name="password" label={mode === 'reset' ? 'New password' : 'Password'} kind="password"
                    value={password} onChange={setPassword} autoComplete={creatingPassword ? 'new-password' : 'current-password'}
                    minLength={creatingPassword ? 12 : undefined} />
                )}
                {creatingPassword && (
                  <AccountField name="confirm-password" label="Confirm password" kind="password" value={confirmation}
                    onChange={setConfirmation} autoComplete="new-password" minLength={12} />
                )}
              </div>
              {creatingPassword && <p className="customer-account-hint">Use at least 12 characters.</p>}
              {mode === 'login' && (
                <div className="customer-account-options">
                  <label><input type="checkbox" name="rememberMe" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /> Remember me</label>
                  <Link to={`/account?mode=forgot${returnPage ? `&next=${returnPage}` : ''}`}>Forgot password?</Link>
                </div>
              )}
              {error && <p role="alert" className="customer-account-feedback error">{error}</p>}
              {noticeText && <p role="status" className="customer-account-feedback">{noticeText}</p>}
              <button type="submit" className="customer-account-submit" disabled={checking || submitting}>
                <LogIn aria-hidden="true" /> {checking ? 'Checking your account…' : submitting ? 'Please wait…' : buttonText}
              </button>
            </form>
          )}

          <div className="customer-account-divider" aria-hidden="true"><Leaf /></div>
          <div className="customer-account-links">
            {orderNumber ? (
              <><Link to={`/order-confirmation/${encodeURIComponent(orderNumber)}`}>Back to your order</Link><Link to={loginPath}>Sign in</Link></>
            ) : mode === 'login' && returnPage === 'checkout' ? (
              <Link to="/checkout">Continue as guest <ArrowRight aria-hidden="true" /></Link>
            ) : mode === 'login' ? (
              <>New to NS SOANS? <Link to={registerPath}>Create Account <ArrowRight aria-hidden="true" /></Link></>
            ) : mode === 'register' ? (
              <>Already have an account? <Link to={loginPath}>Sign In <ArrowRight aria-hidden="true" /></Link></>
            ) : (
              <><Link to={loginPath}>Back to Sign In</Link><a href={`mailto:${supportEmail}`}>Contact support</a></>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
