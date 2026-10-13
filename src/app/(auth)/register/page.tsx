"use client";

import { Button, Card, Input, Label, TextField } from "@heroui/react";
import NextLink from "next/link";

export default function RegisterPage() {
  return (
    <Card className="w-full max-w-sm">
      <Card.Header>
        <Card.Title>Criar conta</Card.Title>
        <Card.Description>Preencha os dados para se cadastrar.</Card.Description>
      </Card.Header>
      <Card.Content>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => e.preventDefault()}
        >
          <TextField name="name" isRequired fullWidth>
            <Label>Nome</Label>
            <Input type="text" autoComplete="name" placeholder="Seu nome" />
          </TextField>
          <TextField name="email" isRequired fullWidth>
            <Label>E-mail</Label>
            <Input type="email" autoComplete="email" placeholder="voce@exemplo.com" />
          </TextField>
          <TextField name="password" isRequired fullWidth>
            <Label>Senha</Label>
            <Input type="password" autoComplete="new-password" placeholder="••••••••" />
          </TextField>
          <TextField name="confirmPassword" isRequired fullWidth>
            <Label>Confirmar senha</Label>
            <Input type="password" autoComplete="new-password" placeholder="••••••••" />
          </TextField>
          <Button type="submit" fullWidth>
            Criar conta
          </Button>
        </form>
      </Card.Content>
      <Card.Footer className="justify-center text-sm">
        Já tem uma conta?{" "}
        <NextLink href="/login" className="link ml-1">
          Entrar
        </NextLink>
      </Card.Footer>
    </Card>
  );
}
