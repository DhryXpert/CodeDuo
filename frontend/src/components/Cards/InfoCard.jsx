export default function InfoCard({ icon, label, value, color = 'bg-[#875cf5]' }) {
  return (
    <div className="flex items-center gap-5 bg-white dark:bg-[#1a1a24] p-5 rounded-2xl shadow-sm border border-gray-200/70 dark:border-slate-800">
      <div
        className={`w-13 h-13 flex items-center justify-center text-2xl text-white ${color} rounded-full shrink-0 shadow-md shadow-purple-500/15`}
      >
        {icon}
      </div>
      <div>
        <h6 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">{label}</h6>
        <span className="text-xl font-semibold text-slate-900 dark:text-white">{value}</span>
      </div>
    </div>
  );
}
