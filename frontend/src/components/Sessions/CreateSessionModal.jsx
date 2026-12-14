import { useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../Modal';
import Input from '../Inputs/Input';
import axiosInstance from '../../utils/axiosInstance';
import { API_PATHS } from '../../utils/apiPaths';

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
];

export default function CreateSessionModal({ isOpen, onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a session title.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const response = await axiosInstance.post(API_PATHS.SESSIONS.CREATE, {
        title: title.trim(),
        language,
      });
      const session = response.data?.session;
      toast.success('Session created!');
      setTitle('');
      setLanguage('javascript');
      onCreated?.(session);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create 1-on-1 Session">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Session Title"
          placeholder="e.g., Binary Trees & Recursion Review"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div>
          <label className="text-[13px] font-medium text-slate-700 dark:text-slate-300 block mb-2">
            Initial Language
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full text-sm text-slate-900 dark:text-slate-100 bg-slate-100 dark:bg-[#252532] rounded-lg px-4 py-3 border border-slate-200 dark:border-slate-700/60 outline-none focus:border-[#875cf5]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        {error && <p className="text-red-500 text-xs">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 text-sm font-medium rounded-lg text-white bg-[#875cf5] hover:bg-[#7546eb] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Creating...' : 'Create Session'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
