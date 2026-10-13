"use client";

import { Button, Card, Input, Label, TextField } from "@heroui/react";
import NextLink from "next/link";

export default function LoginPage() {
  return (
    <Card className="w-full max-w-sm">
      <Card.Header>
        <Card.Title>Entrar</Card.Title>
        <Card.Description>Acesse sua conta para continuar.</Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => e.preventDefault()}
        >
          <TextField name="email" isRequired fullWidth>
            <Label>E-mail</Label>
            <Input type="email" autoComplete="email" placeholder="voce@exemplo.com" />
          </TextField>
          <TextField name="password" isRequired fullWidth>
            <Label>Senha</Label>
            <Input type="password" autoComplete="current-password" placeholder="••••••••" />
          </TextField>
          <Button type="submit" fullWidth>
            Entrar
          </Button>
        </form>
      </Card.Content>
      <Card.Footer className="justify-center text-sm">
        Não tem uma conta?{" "}
        <NextLink href="/register" className="link ml-1">
          Cadastre-se
        </NextLink>
      </Card.Footer>
    </Card>
  );
}
