import { MdClose } from 'react-icons/md';

export default function Modal({ children, isOpen, onClose, title }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-center items-center w-full h-full overflow-y-auto bg-black/40 backdrop-blur-[1px] p-4">
      <div className="relative w-full max-w-lg">
        <div className="bg-white dark:bg-[#1a1a24] rounded-xl shadow-xl border border-gray-200/70 dark:border-slate-800">
          <div className="flex items-center justify-between p-4 md:p-5 border-b border-gray-200/70 dark:border-slate-800">
            <h3 className="text-lg font-medium text-slate-900 dark:text-white">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="text-slate-400 hover:bg-slate-100 dark:hover:bg-[#252532] hover:text-slate-900 dark:hover:text-white rounded-lg w-8 h-8 inline-flex justify-center items-center cursor-pointer"
            >
              <MdClose className="text-lg" />
            </button>
          </div>

          <div className="p-4 md:p-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
