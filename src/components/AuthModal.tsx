'use client';

import { useEffect, useRef, useState } from 'react';
import { useLoginWithEmail } from '@privy-io/react-auth';

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function AuthModal({ open, onClose }: Props) {
  const { sendCode, loginWithCode } = useLoginWithEmail();

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(60);

  const codeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || step !== 'code' || countdown <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      setCountdown((current) => current - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [open, step, countdown]);

  useEffect(() => {
    if (open && step === 'code') {
      codeInputRef.current?.focus();
    }
  }, [open, step]);

  useEffect(() => {
    if (!open) {
      setError('');
    }
  }, [open]);

  if (!open) return null;

  async function handleSendCode() {
    setError('');
    setLoading(true);

    try {
      await sendCode({ email });
      setCode('');
      setCountdown(60);
      setStep('code');
    } catch {
      setError('Não foi possível enviar o código. Verifique o e-mail e tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode() {
    if (code.length !== 6) {
      setError('Digite os 6 dígitos do código recebido.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await loginWithCode({ code });
      onClose();
    } catch {
      setError('Código inválido ou expirado. Confira os dígitos e tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode() {
    setError('');
    setLoading(true);

    try {
      await sendCode({ email });
      setCode('');
      setCountdown(60);
      codeInputRef.current?.focus();
    } catch {
      setError('Não foi possível reenviar o código. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  function handleCodeChange(value: string) {
    setCode(value.replace(/\D/g, '').slice(0, 6));
    setError('');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-[#0806FF] to-[#5858FD] p-4 sm:p-8">
      <div className="relative w-full max-w-[500px] rounded-[20px] bg-white px-[30px] py-[30px] shadow-xl sm:max-w-[480px]">
        {/* Cabeçalho */}
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-[#1000ff] text-sm font-bold text-white">
            Z
          </div>

          <span className="text-[17px] font-extrabold tracking-tight text-[#0800d9]">
            Zimbo
          </span>

          <span className="text-[11px] font-normal text-[#777b91]">
            PDV
          </span>
        </div>

        {step === 'email' ? (
          <>
            <h2 className="mb-1 text-[23px] font-bold leading-tight tracking-tight text-[#080b36]">
              Entrar no PDV
            </h2>

            <p className="mb-5 text-[13px] leading-[21px] text-[#737994]">
              Use o email do seu negócio. Enviaremos um código de 6 dígitos.
            </p>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleSendCode();
              }}
            >
              <label
                htmlFor="email"
                className="mb-1.5 block text-[12px] font-semibold text-[#101333]"
              >
                Email
              </label>

              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nome@empresa.com"
                autoComplete="email"
                required
                className="mb-4 h-[43px] w-full rounded-[9px] border border-[#d0d1e9] bg-white px-3 text-[13px] text-[#101333] outline-none transition placeholder:text-[#a1a3b8] focus:border-[#1000ff] focus:ring-2 focus:ring-[#1000ff]/10"
              />

              <button
                type="submit"
                disabled={loading}
                className="flex h-[48px] w-full items-center justify-center rounded-[10px] bg-[#1000ff] text-[14px] font-bold text-white transition hover:bg-[#0800d9] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Enviando código...' : 'Enviar código'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-[23px] font-bold leading-tight tracking-tight text-[#080b36]">
              Confirme o código
            </h2>

            <p className="mb-4 text-[13px] leading-[21px] text-[#737994]">
              Enviamos para{' '}
              <span className="font-bold text-[#101333]">{email}</span>.
            </p>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleVerifyCode();
              }}
            >
              <div className="relative mb-4">
                <input
                  ref={codeInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => handleCodeChange(event.target.value)}
                  maxLength={6}
                  aria-label="Código de verificação de seis dígitos"
                  required
                  className="h-[47px] w-full rounded-[9px] border border-[#d0d1e9] bg-white px-3 text-center text-[20px] font-bold tracking-[0.65em] text-[#101333] outline-none transition focus:border-[#1000ff] focus:ring-2 focus:ring-[#1000ff]/10"
                  placeholder="······"
                />
              </div>

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="flex h-[48px] w-full items-center justify-center rounded-[10px] bg-[#1000ff] text-[14px] font-bold text-white transition hover:bg-[#0800d9] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Verificando...' : 'Entrar'}
              </button>
            </form>

            <div className="mt-4 text-center text-[12px] text-[#8588a2]">
              {countdown > 0 ? (
                <span>
                  Reenviar código em 0:
                  {String(countdown).padStart(2, '0')}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleResendCode()}
                  disabled={loading}
                  className="font-medium text-[#1000ff] transition hover:underline disabled:opacity-60 cursor-pointer"
                >
                  Reenviar código
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setStep('email');
                setCode('');
                setError('');
              }}
              className="mt-3 w-full text-center text-[12px] text-[#8588a2] transition hover:text-[#1000ff] cursor-pointer"
            >
              Voltar e alterar e-mail
            </button>
          </>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-[12px] leading-5 text-red-600"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}