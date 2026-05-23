export const GlobalStyles = () => (
  <style>{`
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #FAF8F4; }
    ::-webkit-scrollbar { width: 4px; height: 4px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #d4d0c8; border-radius: 4px; }
    @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.5; } }
    @keyframes shake { 0%,100% { transform: translateX(0); } 20%,60% { transform: translateX(-8px); } 40%,80% { transform: translateX(8px); } }
    .slide-up { animation: slideUp 0.3s ease; }
    .fade-in { animation: fadeIn 0.25s ease; }
    .pulse { animation: pulse 1.5s ease-in-out infinite; }
    .shake { animation: shake 0.4s ease; }
    input:focus, textarea:focus, select:focus { outline: none; }
    button:active { transform: scale(0.97); }
  `}</style>
);
