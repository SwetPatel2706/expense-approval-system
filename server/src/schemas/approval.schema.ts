import { z } from "zod";

export const actOnApprovalSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    comment: z.string().trim().max(1000).optional(),
  })
  .refine((body) => body.action !== "REJECT" || Boolean(body.comment), {
    path: ["comment"],
    message: "A reason is required to reject an expense",
  });

export type ActOnApprovalBody = z.infer<typeof actOnApprovalSchema>;
