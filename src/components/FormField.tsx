"use client";

import { ErrorMessage, Field, type FieldProps } from "formik";

type FormFieldProps = {
  name: string;
  label: string;
  placeholder?: string;
  maxLength?: number;
  uppercase?: boolean;
  type?: string;
  disabled?: boolean;
};

export function FormField({
  name,
  label,
  placeholder,
  maxLength,
  uppercase = false,
  type = "text",
  disabled = false,
}: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium text-stone-700">
        {label}
      </label>
      <Field name={name}>
        {({ field, form }: FieldProps<string>) => (
          <input
            {...field}
            id={name}
            type={type}
            maxLength={maxLength}
            placeholder={placeholder}
            disabled={disabled}
            className="input"
            onChange={(event) => {
              const value = uppercase ? event.target.value.toUpperCase() : event.target.value;
              void form.setFieldValue(name, value);
            }}
          />
        )}
      </Field>
      <ErrorMessage name={name} component="p" className="text-xs font-medium text-red-600" />
    </div>
  );
}
