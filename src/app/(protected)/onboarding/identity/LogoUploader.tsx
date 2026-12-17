'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';

import { resizeImage } from '@/lib/image';
import FormFieldError from './FormFieldError';

type LogoUploaderProps = {
  highlighted?: boolean;
  value: string;
  onChange: (value: string) => void;
};

export default function LogoUploader({
  highlighted = false,
  value,
  onChange,
}: LogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  async function handleChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError('');
    setProcessing(true);

    try {
      const resizedImage = await resizeImage(file);

      onChange(resizedImage);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar a imagem.',
      );
    } finally {
      setProcessing(false);
      event.target.value = '';
    }
  }

  return (
    <div className="mb-6 flex items-center gap-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={`flex h-[84px] w-[84px] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[20px] border-2 border-dashed bg-white text-xs text-[#7777A6] transition hover:border-[#0806FF] ${highlighted ? 'border-[#0806FF]' : 'border-[#B9B9DF]'}`}
        aria-label="Selecionar logo do negócio"
      >
        {value ? (
          <Image
            src={value}
            alt="Prévia da logo"
            width={512}
            height={512}
            unoptimized
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="px-2 text-center">
            Foto ou logo
          </span>
        )}
      </button>

      <div>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={processing}
          className="cursor-pointer rounded-lg border border-[#D8D8EF] bg-white px-3 py-2 text-xs font-semibold text-[#0806FF] transition hover:bg-[#F9F9FF] disabled:cursor-wait disabled:opacity-60"
        >
          {processing
            ? 'Processando...'
            : value
              ? 'Trocar imagem'
              : 'Enviar imagem'}
        </button>

        <p className="mt-2 text-xs text-[#7777A6]">
          PNG, JPG ou WebP, até 2 MB.
        </p>

        <FormFieldError message={error} />
      </div>
    </div>
  );
}