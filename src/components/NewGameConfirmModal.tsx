import React, { useEffect } from 'react';

interface NewGameConfirmModalProps {
  onConfirm: () => void;
  onCancel: () => void;
}

export const NewGameConfirmModal: React.FC<NewGameConfirmModalProps> = ({
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="New Game Confirmation"
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#04060d]/88"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0a0f1d] border-4 border-red-400 shadow-[0_0_0_4px_#020617] p-6 text-center"
      >
        <div className="inline-block px-3 py-1 bg-red-950 border-2 border-red-500 font-pixel text-[10px] text-red-300 mb-4">
          WARNING
        </div>

        <p className="font-pixel text-xs sm:text-sm leading-loose text-white">
          Are you sure you want to add a new game your changes will be{' '}
          <span className="text-red-500 animate-lost-text font-bold">Lost!</span>
        </p>

        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-500 border-2 border-red-200 text-white font-pixel text-[10px] sm:text-xs cursor-pointer active:translate-y-0.5"
          >
            YES, NEW GAME
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 border-2 border-slate-400 text-slate-100 font-pixel text-[10px] sm:text-xs cursor-pointer active:translate-y-0.5"
          >
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
};
