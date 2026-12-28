import * as Yup from "yup";

export const CURP_REGEX = /^[A-Z]{4}\d{6}[HMX][A-Z0-9]{7}$/;
export const CLAVE_ELECTOR_REGEX = /^[A-Z]{6}\d{8}[A-Z]\d{3}$/;
export const PHONE_REGEX = /^\d{10}$/;
export const NAME_REGEX = /^[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ\s.'-]*$/i;
export const CLABE_REGEX = /^\d{18}$/;

export function isValidClabe(clabe: string): boolean {
  if (!CLABE_REGEX.test(clabe)) return false;
  const weights = [3, 7, 1];
  const sum = clabe
    .slice(0, 17)
    .split("")
    .reduce((total, digit, index) => total + ((Number(digit) * weights[index % 3]) % 10), 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(clabe[17]);
}

export const USERNAME_REGEX = /^[a-zA-Z0-9._]{4,30}$/;

export const loginSchema = Yup.object({
  username: Yup.string().trim().required("El usuario es obligatorio"),
  password: Yup.string().required("La contraseña es obligatoria"),
});

export const passwordSchema = Yup.string()
  .required("La contraseña es obligatoria")
  .min(8, "La contraseña debe tener al menos 8 caracteres");

export const registroSchema = Yup.object({
  username: Yup.string()
    .trim()
    .required("El usuario es obligatorio")
    .matches(USERNAME_REGEX, "Usa de 4 a 30 letras, números, punto o guion bajo"),
  password: passwordSchema,
  confirmPassword: Yup.string()
    .required("Confirma la contraseña")
    .oneOf([Yup.ref("password")], "Las contraseñas no coinciden"),
  nombre: Yup.string().trim().required("El nombre es obligatorio").matches(NAME_REGEX, "Usa solo letras"),
  apellidoPaterno: Yup.string()
    .trim()
    .required("El apellido paterno es obligatorio")
    .matches(NAME_REGEX, "Usa solo letras"),
  apellidoMaterno: Yup.string()
    .trim()
    .required("El apellido materno es obligatorio")
    .matches(NAME_REGEX, "Usa solo letras"),
  curp: Yup.string()
    .trim()
    .required("El CURP es obligatorio")
    .transform((value: string) => value.toUpperCase())
    .length(18, "El CURP debe tener 18 caracteres")
    .matches(CURP_REGEX, "El CURP no tiene un formato válido"),
  birthDate: Yup.string().required("La fecha de nacimiento es obligatoria"),
  claveElector: Yup.string()
    .trim()
    .required("La clave de elector es obligatoria")
    .transform((value: string) => value.toUpperCase().replace(/\s/g, ""))
    .length(18, "La clave de elector debe tener 18 caracteres")
    .matches(CLAVE_ELECTOR_REGEX, "La clave de elector no tiene un formato válido"),
  seccion: Yup.string().trim().required("La sección es obligatoria").matches(/^\d{4}$/, "La sección debe tener 4 dígitos"),
  phone: Yup.string().trim().required("El teléfono es obligatorio").matches(PHONE_REGEX, "Usa 10 dígitos"),
  referrerName: Yup.string().trim().required("El nombre de quien te refirió es obligatorio"),
  referrerPhone: Yup.string()
    .trim()
    .required("El teléfono de quien te refirió es obligatorio")
    .matches(PHONE_REGEX, "Usa 10 dígitos"),
  clabe: Yup.string()
    .trim()
    .required("La CLABE es obligatoria")
    .transform((value: string) => value.replace(/\D/g, ""))
    .matches(CLABE_REGEX, "La CLABE debe tener 18 dígitos")
    .test("clabe", "La CLABE no es válida", (value) => Boolean(value && isValidClabe(value))),
});

export const clientClabeSchema = Yup.object({
  clabe: Yup.string()
    .trim()
    .required("La CLABE es obligatoria")
    .transform((value: string) => value.replace(/\D/g, ""))
    .matches(CLABE_REGEX, "La CLABE debe tener 18 dígitos")
    .test("clabe", "La CLABE no es válida", (value) => Boolean(value && isValidClabe(value))),
});

export const loanRequestSchema = Yup.object({
  principal: Yup.number()
    .required("El monto es obligatorio")
    .min(500, "El mínimo es $500")
    .max(2000, "El máximo es $2,000"),
  installmentCount: Yup.number().required().min(1).max(4),
  termDays: Yup.number()
    .required("Elige la fecha de pago")
    .integer()
    .min(1, "El plazo mínimo es 1 día")
    .max(60, "El plazo máximo es de 60 días naturales")
    .test("pagos", "El plazo debe tener al menos un día por cada pago.", (termDays, context) => {
      return Number(termDays) >= Number(context.parent.installmentCount);
    }),
  installmentDays: Yup.array()
    .of(Yup.number().integer().min(1).max(60).required())
    .required("Elige la fecha de cada pago")
    .test("fechas", "Cada pago debe caer en un día posterior, entre 1 y 60.", (days, context) => {
      if (!days || days.length !== context.parent.installmentCount) return false;
      return days.every((day, index) => index === 0 || day > (days[index - 1] ?? 0));
    }),
});

export const bankAccountSchema = Yup.object({
  kind: Yup.string().oneOf(["DISPERSION", "COBRO"]).required(),
  alias: Yup.string().trim().required("El alias es obligatorio"),
  bankName: Yup.string().trim().required("El banco es obligatorio"),
  holder: Yup.string().trim().required("El titular es obligatorio"),
  clabe: Yup.string().trim().required("La CLABE es obligatoria").matches(CLABE_REGEX, "La CLABE debe tener 18 dígitos"),
});

export const resetSchema = Yup.object({
  username: Yup.string().trim().required("El usuario es obligatorio"),
  password: passwordSchema,
  confirmPassword: Yup.string()
    .required("Confirma la contraseña")
    .oneOf([Yup.ref("password")], "Las contraseñas no coinciden"),
});

export const paymentSchema = Yup.object({
  clientCurp: Yup.string().required().length(18),
  loanId: Yup.string().required("Elige el préstamo"),
  bankAccountId: Yup.string().required("Elige la cuenta de cobro"),
  amount: Yup.number().required().positive("El monto debe ser mayor a 0"),
  paidAt: Yup.string().required("La fecha es obligatoria"),
  reference: Yup.string().trim().required("La referencia es obligatoria"),
});
