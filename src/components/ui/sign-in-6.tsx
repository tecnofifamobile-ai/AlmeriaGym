"use client";

// Sign In Split Screen by felipemenezes098 (MIT), supplied by the project owner.
import { useState } from 'react'
import { LogoClub } from '@/components/brand/LogoClub'
import { ModalAnimado } from '@/components/ui/ModalAnimado'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06L5.84 9.9C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  )
}

type SignIn6Props = {
  action?: (formData: FormData) => void | Promise<void>
  pending?: boolean
  error?: string
}

export function SignIn6({ action, pending = false, error }: SignIn6Props) {
  const [accountNoticeOpen, setAccountNoticeOpen] = useState(false)

  return (
    <>
    <Card className="grid w-full gap-0 overflow-hidden p-0 md:grid-cols-2">
      <div className="sign-in-6-photo text-primary-foreground relative hidden flex-col justify-between overflow-hidden p-10 md:flex">
        <div className="relative flex items-center gap-2.5">
          <LogoClub size="sm" className="rounded-lg bg-white" />
          <span className="text-sm font-semibold tracking-tight">AcroStella</span>
        </div>
        <div className="relative mt-auto flex flex-col gap-3">
          <h2 className="text-[26px] leading-[1.15] font-semibold tracking-tight">
            Donde la acrobática<br />
            se automatiza sola.
          </h2>
          <p className="text-xs text-white/90">Sección ACRO · Ingeniado por Responsable A.</p>
        </div>
      </div>
      <form action={action} onSubmit={!action ? (event) => event.preventDefault() : undefined} className="flex flex-col justify-center gap-5 p-8">
        <div className="flex flex-col gap-1">
          <span className="text-lg font-semibold">Te damos la bienvenida</span>
          <span className="text-muted-foreground text-xs">Inicia sesión en el panel de AcroStella.</span>
        </div>
        <Button type="button" variant="outline" className="w-full justify-center gap-2">
          <GoogleIcon />
          Continuar con Google
        </Button>
        <div className="flex items-center gap-3">
          <span className="bg-border h-px flex-1" />
          <span className="text-muted-foreground text-[11px] uppercase">o</span>
          <span className="bg-border h-px flex-1" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-email" className="text-xs">Correo electrónico</Label>
            <Input id="ss-email" name="email" type="email" placeholder="you@acrostella.com" autoComplete="email" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="ss-password" className="text-xs">Contraseña</Label>
              <a href="#" className="text-muted-foreground hover:text-foreground text-xs">¿Olvidaste tu contraseña?</a>
            </div>
            <Input id="ss-password" name="password" type="password" placeholder="••••••••" autoComplete="current-password" required />
          </div>
        </div>
        {error ? <p role="alert" className="text-xs text-red-600">{error}</p> : null}
        <Button type="submit" disabled={pending} className="w-full">{pending ? 'Iniciando sesión…' : 'Iniciar sesión'}</Button>
        <p className="text-muted-foreground text-center text-xs">
          Sin cuenta?{' '}
          <button type="button" onClick={() => setAccountNoticeOpen(true)} className="text-foreground cursor-pointer rounded-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">Crear cuenta</button>
        </p>
      </form>
    </Card>
    <ModalAnimado abierto={accountNoticeOpen} onCerrar={() => setAccountNoticeOpen(false)} etiqueta="Crear una cuenta de AcroStella" tamano="sm">
      <div className="sign-in-6-theme p-7 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <LogoClub size="md" className="bg-white" />
          <div>
            <p className="text-sm font-semibold">AcroStella</p>
            <p className="text-muted-foreground text-xs">Acceso reservado al equipo</p>
          </div>
        </div>
        <h2 className="text-xl leading-tight font-semibold tracking-tight">Tu acceso empieza con el equipo.</h2>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">Las cuentas de AcroStella las crea un administrador autorizado desde Gestión de usuarios. Solicita tu acceso al equipo del club.</p>
        <p className="text-muted-foreground mt-3 text-sm leading-relaxed">Contacta con la dirección de la sección para solicitar tu acceso al panel.</p>
        <Button type="button" onClick={() => setAccountNoticeOpen(false)} className="mt-6 w-full">Entendido</Button>
      </div>
    </ModalAnimado>
    </>
  )
}

export default SignIn6;
