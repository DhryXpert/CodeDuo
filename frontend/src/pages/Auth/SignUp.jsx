import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthLayout from '../../components/layouts/AuthLayout';
import Input from '../../components/Inputs/Input';
import { validateEmail } from '../../utils/helper';
import { supabase } from '../../lib/supabase';
import { useUser } from '../../context/UserContext';

export default function SignUp() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('student');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState('');

  const navigate = useNavigate();
  const { user, fetchUserProfile } = useUser();

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  if (confirmationEmail) {
    return (
      <AuthLayout>
        <div className="card space-y-4">
          <span className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-purple-100 text-[#875cf5] dark:bg-[#2a2040] dark:text-purple-300">
            Email Verification Required
          </span>
          <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
            Check your email for confirmation link
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            We sent a verification link to <span className="font-medium text-slate-900 dark:text-white">{confirmationEmail}</span>.
            Please confirm your email address, then sign in to access your {role} dashboard.
          </p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="btn-primary"
          >
            Go to Login
          </button>
        </div>
      </AuthLayout>
    );
  }

  const handleSignUp = async (e) => {
    e.preventDefault();

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (!data.session) {
        setConfirmationEmail(email.trim());
        toast.success('Check your email for the confirmation link!');
        return;
      }

      await fetchUserProfile();
      toast.success('Account created successfully!');
      navigate('/dashboard');
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div>
        <h3 className="text-2xl font-semibold text-slate-900 dark:text-white">Create an Account</h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 mb-6">
          Join CodeDuo as a Mentor or Student
        </p>

        <form onSubmit={handleSignUp}>
          <div className="mb-4">
            <label className="text-[13px] font-medium text-slate-700 dark:text-slate-300 block mb-2">
              I am joining as a
            </label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'student', label: 'Student' },
                { value: 'mentor', label: 'Mentor' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRole(option.value)}
                  className={`py-2.5 px-4 rounded-lg text-sm font-medium border cursor-pointer transition-colors ${
                    role === option.value
                      ? 'bg-[#875cf5] text-white border-[#875cf5]'
                      : 'bg-slate-100 dark:bg-[#252532] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            label="Full Name"
            placeholder="Alex Rivera"
            type="text"
          />

          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            label="Email Address"
            placeholder="alex@example.com"
            type="email"
          />

          <Input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            label="Password"
            placeholder="Min 6 characters"
            type="password"
          />

          {error && <p className="text-red-500 text-xs pb-2.5">{error}</p>}

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Creating account...' : 'SIGN UP'}
          </button>

          <p className="text-[13px] text-slate-700 dark:text-slate-300 mt-4">
            Already have an account?{' '}
            <Link className="font-medium text-[#875cf5] underline" to="/login">
              Login
            </Link>
          </p>
        </form>
      </div>
    </AuthLayout>
  );
}
