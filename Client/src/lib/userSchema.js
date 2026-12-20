import { z } from "zod";

const clean = (text) => String(text).replace(/[<>]/g, "").trim();

const userSchema = z.object({
  name: z.coerce
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Maximum 60 characters")
    .transform(clean),
  email: z.coerce.string().email("Enter a valid corporate email"),
  age: z.coerce
    .number()
    .min(18, "Minimum age is 18")
    .max(100, "Maximum age is 100")
    .optional(),
  department: z.string().min(2, "Select a department"),
});

export const supplierSchema = z.object({
  companyName: z.string().min(2, "Company name is required").transform(clean),
  contactPerson: z.string().min(2, "Contact person is required").transform(clean),
  email: z.string().email("Valid email required"),
  phone: z.string().min(7, "Phone number required").transform(clean),
  address: z.string().min(4, "Address required").transform(clean),
  category: z.string().min(2, "Category required"),
});

export default userSchema;
