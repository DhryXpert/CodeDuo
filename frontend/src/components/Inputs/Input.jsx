import { useState } from 'react';
import { FaRegEye, FaRegEyeSlash } from 'react-icons/fa6';

export default function Input({ value, onChange, placeholder, label, type = 'text' }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div>
      {label && (
        <label className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
      )}

      <div className="input-box items-center">
        <input
          type={type === 'password' ? (showPassword ? 'text' : 'password') : type}
          placeholder={placeholder}
          className="w-full bg-transparent outline-none text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          value={value}
          onChange={onChange}
        />

        {type === 'password' &&
          (showPassword ? (
            <FaRegEye
              size={20}
              className="text-primary cursor-pointer shrink-0"
              onClick={() => setShowPassword(false)}
            />
          ) : (
            <FaRegEyeSlash
              size={20}
              className="text-slate-400 cursor-pointer shrink-0"
              onClick={() => setShowPassword(true)}
            />
          ))}
      </div>
    </div>
  );
}
