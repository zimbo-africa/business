'use client';
import { usePrivy } from '@privy-io/react-auth';

export default function PVDPage() {
  
  const { logout } = usePrivy();

  return (
    <main>
        <h1>PDV</h1>
        <button 
          onClick={logout} 
          className='cursor-pointer rounded-lg bg-[#0806FF] px-5 py-3 font-medium text-white transition hover:bg-[#0000ad] active:scale-95'
          >
            Logout
          </button>
      </main>
  )
}
