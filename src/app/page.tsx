'use client';

import { useState } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import AuthModal from '../components/AuthModal';

export default function Home() {
  const { ready, authenticated, logout } = usePrivy();
  const [authOpen, setAuthOpen] = useState(false);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <p className="text-sm text-gray-500">Carregando...</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-6 text-gray-900">
      <div className="w-full max-w-md space-y-6 text-center">
        <h1 className="text-3xl font-bold">
          Bem-vindo!
        </h1>

        <p className="text-gray-500">
          {authenticated
            ? 'Você já está autenticado!'
            : 'Entre ou cadastre-se utilizando seu e-mail.'}
        </p>

        {authenticated ? (
          <button
            type="button"
            onClick={logout}
            className="w-full rounded-lg border border-gray-300 bg-white px-5 py-3 font-medium text-gray-700 transition hover:bg-gray-100"
          >
            Sair
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              console.log('Botão clicado');
              setAuthOpen(true);
            }}
            className="w-full rounded-lg bg-[#0806FF] px-5 py-3 font-medium text-white transition hover:bg-[#0000ad] cursor-pointer"
          >
            Entrar ou cadastrar-se
          </button>
        )}
      </div>

      {!authenticated && (
        <AuthModal
          open={authOpen}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </main>
  );
}