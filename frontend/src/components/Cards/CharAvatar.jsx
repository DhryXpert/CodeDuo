import { getInitials } from '../../utils/helper';

export default function CharAvatar({ fullName, width = 'w-12', height = 'h-12', style = '' }) {
  return (
    <div
      className={`${width} ${height} ${style} flex items-center justify-center rounded-full text-[#875cf5] font-semibold bg-purple-100 dark:bg-[#2a2040] dark:text-purple-300 select-none`}
    >
      {getInitials(fullName || '')}
    </div>
  );
}
