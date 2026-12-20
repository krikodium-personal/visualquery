-- false = cuenta creada con Google, sin contraseña propia. Las cuentas que ya existían quedan en true:
-- no hay forma de distinguir las de Google (su hash es aleatorio), así que siguen recibiendo el mail normal de restablecer.
ALTER TABLE "User" ADD COLUMN "hasPassword" BOOLEAN NOT NULL DEFAULT true;
