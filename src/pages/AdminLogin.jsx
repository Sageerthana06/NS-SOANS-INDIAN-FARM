import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Eye, EyeOff, KeyRound, Leaf, LockKeyhole, Mail, ShieldAlert } from 'lucide-react';

function ReferenceMascot({ expression, gaze }) {
  const expressionY = expression === 'bashful' ? 1.2 : expression === 'shy' ? 2 : 0;
  const pupilX = gaze.x * 3.4;
  const pupilY = gaze.y * 2.8 + expressionY;

  return (
    <div className={`admin-reference-mascot admin-reference-mascot--${expression}`} aria-hidden="true">
      <img
        className="admin-reference-artwork"
        src="/images/admin-login-art.webp"
        alt=""
        draggable="false"
      />
      <svg className="admin-reference-eyes" viewBox="0 0 900 1146" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="admin-eye-cover" cx=".46" cy=".4">
            <stop offset="0" stopColor="#fff8e9" />
            <stop offset="1" stopColor="#f2e3ca" />
          </radialGradient>
          <radialGradient id="admin-iris" cx=".38" cy=".28">
            <stop offset="0" stopColor="#17120f" />
            <stop offset=".74" stopColor="#1c120d" />
            <stop offset=".9" stopColor="#8c4e2c" />
            <stop offset="1" stopColor="#392016" />
          </radialGradient>
          <clipPath id="admin-left-pupil-clip">
            <ellipse cx="355" cy="438" rx="43" ry="48" />
          </clipPath>
          <clipPath id="admin-right-pupil-clip">
            <ellipse cx="531" cy="360" rx="38" ry="43" />
          </clipPath>
        </defs>
        <g className="admin-reference-open-eyes">
          <ellipse cx="355" cy="438" rx="46" ry="51" fill="url(#admin-eye-cover)" />
          <ellipse cx="531" cy="360" rx="40" ry="46" fill="url(#admin-eye-cover)" />
          <g clipPath="url(#admin-left-pupil-clip)">
            <g className="admin-reference-pupil" style={{ transform: `translate(${pupilX}px, ${pupilY}px)` }}>
              <ellipse cx="355" cy="438" rx="42" ry="48" fill="url(#admin-iris)" stroke="#4b2b1d" strokeWidth="2" />
              <circle cx="343" cy="424" r="8" fill="#fffdf7" />
              <circle cx="366" cy="450" r="3" fill="#e9b873" />
            </g>
          </g>
          <g clipPath="url(#admin-right-pupil-clip)">
            <g className="admin-reference-pupil" style={{ transform: `translate(${pupilX * 0.88}px, ${pupilY * 0.88}px)` }}>
              <ellipse cx="531" cy="360" rx="37" ry="43" fill="url(#admin-iris)" stroke="#4b2b1d" strokeWidth="2" />
              <circle cx="520" cy="347" r="7" fill="#fffdf7" />
              <circle cx="540" cy="376" r="3" fill="#e9b873" />
            </g>
          </g>
        </g>
        <g className="admin-reference-blush">
          <ellipse cx="251" cy="526" rx="25" ry="10" fill="#e78172" />
          <ellipse cx="618" cy="449" rx="22" ry="9" fill="#e78172" />
        </g>
        <g className="admin-reference-closed-eyes">
          <g className="admin-reference-eyelid admin-reference-eyelid--left">
            <ellipse cx="355" cy="438" rx="59" ry="61" fill="url(#admin-eye-cover)" />
            <path d="M302 439q53 41 106 0" fill="none" stroke="#67402a" strokeLinecap="round" strokeWidth="9" />
          </g>
          <g className="admin-reference-eyelid admin-reference-eyelid--right">
            <ellipse cx="531" cy="360" rx="53" ry="55" fill="url(#admin-eye-cover)" />
            <path d="M484 359q47 37 94 0" fill="none" stroke="#67402a" strokeLinecap="round" strokeWidth="9" />
          </g>
        </g>
      </svg>
    </div>
  );
}

export default function AdminLogin() {
  const reduceMotion = useReducedMotion();
  const typingTimer = useRef(null);
  const [focusedField, setFocusedField] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [typing, setTyping] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const lastPointerGaze = useRef({ x: 0, y: 0 });
  const lastPointerMove = useRef(0);

  useEffect(() => () => window.clearTimeout(typingTimer.current), []);

  useEffect(() => {
    if (reduceMotion || focusedField) return undefined;

    const idleGazes = [
      { x: 0.12, y: -0.08 },
      { x: -0.1, y: 0.04 },
      { x: 0, y: 0 }
    ];
    let idleIndex = 0;
    const idleInterval = window.setInterval(() => {
      if (Date.now() - lastPointerMove.current < 3500) return;
      setGaze(idleGazes[idleIndex % idleGazes.length]);
      idleIndex += 1;
    }, 3600);

    return () => window.clearInterval(idleInterval);
  }, [focusedField, reduceMotion]);

  const expression = focusedField === 'email'
    ? 'welcome'
    : focusedField === 'password'
      ? passwordVisible ? 'curious' : typing ? 'shy' : 'bashful'
      : password
        ? passwordVisible ? 'curious' : 'bashful'
        : 'happy';

  function trackPointer(event) {
    if (event.pointerType === 'touch' || focusedField) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const nextGaze = {
      x: Math.max(-1, Math.min(1, ((event.clientX - bounds.left) / bounds.width - 0.5) * 2)),
      y: Math.max(-1, Math.min(1, ((event.clientY - bounds.top) / bounds.height - 0.5) * 2))
    };
    lastPointerMove.current = Date.now();
    lastPointerGaze.current = nextGaze;
    setGaze(nextGaze);
  }

  function focusField(field) {
    window.clearTimeout(typingTimer.current);
    setFocusedField(field);
    setGaze(field === 'email' ? { x: 0.9, y: 0.1 } : { x: 0.84, y: passwordVisible ? 0.12 : 0.42 });
  }

  function blurField() {
    setFocusedField('');
    setGaze(lastPointerGaze.current);
  }

  function handlePasswordChange(event) {
    setPassword(event.target.value);
    setTyping(true);
    setGaze({ x: 0.8, y: 0.64 });
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      setTyping(false);
      if (focusedField === 'password') {
        setGaze(passwordVisible ? { x: 0.84, y: 0.12 } : { x: 0.84, y: 0.42 });
      }
    }, 650);
  }

  function togglePasswordVisibility() {
    const visible = !passwordVisible;
    window.clearTimeout(typingTimer.current);
    setTyping(false);
    setPasswordVisible(visible);
    if (focusedField === 'password') {
      setGaze(visible ? { x: 0.84, y: 0.12 } : { x: 0.84, y: 0.42 });
    }
  }

  return (
    <main
      className="admin-reference-login"
      onPointerMove={trackPointer}
      onPointerLeave={() => {
        lastPointerGaze.current = { x: 0, y: 0 };
        lastPointerMove.current = Date.now();
        if (!focusedField) setGaze({ x: 0, y: 0 });
      }}
    >
      <div className="admin-reference-card">
        <motion.section
          className="admin-reference-art-panel"
          initial={reduceMotion ? false : { opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          aria-label="NS Soans Indian Farm mascot and spices"
        >
          <div className="admin-reference-light" aria-hidden="true" />
          <ReferenceMascot expression={expression} gaze={gaze} />
          <div className="admin-reference-particles" aria-hidden="true">
            <i /><i /><i /><i /><i /><i />
          </div>
        </motion.section>

        <section className="admin-reference-panel" aria-labelledby="admin-login-heading">
          <motion.div
            className="admin-login-content"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="admin-brand">
              <span className="admin-brand-mark"><Leaf size={31} strokeWidth={1.5} /></span>
              <span className="admin-brand-rule" />
              <p>NS SOANS <span>INDIAN FARM</span></p>
              <span className="admin-brand-rule" />
            </div>

            <div className="admin-form-heading">
              <span className="admin-form-flourish"><Leaf size={16} /></span>
              <h1 id="admin-login-heading">Admin Login</h1>
              <p>Sign in to manage your store.</p>
            </div>

            <form className="admin-login-form" onSubmit={(event) => event.preventDefault()}>
              <label htmlFor="admin-email"><Mail size={18} aria-hidden="true" /> Email address</label>
              <div className="admin-input-wrap">
                <input
                  autoComplete="username"
                  id="admin-email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  onFocus={() => focusField('email')}
                  onBlur={blurField}
                  required
                />
              </div>

              <label htmlFor="admin-password"><KeyRound size={18} aria-hidden="true" /> Password</label>
              <div className="admin-input-wrap">
                <input
                  autoComplete="current-password"
                  id="admin-password"
                  name="password"
                  type={passwordVisible ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={handlePasswordChange}
                  onFocus={() => focusField('password')}
                  onBlur={blurField}
                  required
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={togglePasswordVisibility}
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  aria-pressed={passwordVisible}
                >
                  {passwordVisible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <button className="admin-sign-in" type="submit" disabled>
                <LockKeyhole size={19} aria-hidden="true" />
                <span>Sign In</span>
                <span className="admin-button-sheen" aria-hidden="true" />
              </button>
              <div className="admin-auth-notice" role="status" aria-live="polite">
                <ShieldAlert size={16} aria-hidden="true" />
                <p>Secure admin sign-in is not configured here. No credentials will be sent.</p>
              </div>
            </form>

            <div className="admin-login-footer">
              <span />
              <p>Soans Home Industries · Since 1920</p>
              <span />
            </div>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
