import NextLink from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-zinc-50 p-8 text-center dark:bg-black">
      <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
        Zimbo PDV
      </h1>
      <div className="flex gap-4">
        <NextLink href="/login" className="button button--primary button--lg">
          Entrar
        </NextLink>
        <NextLink
          href="/register"
          className="button button--outline button--lg"
        >
          Cadastrar
        </NextLink>
      </div>
    </div>
  );
}
