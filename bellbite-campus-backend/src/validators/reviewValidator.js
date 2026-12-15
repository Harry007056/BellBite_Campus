import { z } from "zod";

const reviewFields = {
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(2).max(1000),
};

export const createReviewSchema = z.object({
  body: z.object(reviewFields).strict(),
});

export const updateReviewSchema = z.object({
  body: z.object({
    rating: reviewFields.rating.optional(),
    comment: reviewFields.comment.optional(),
  }).strict().refine(
    (data) => Object.keys(data).length > 0,
    "At least one review field is required."
  ),
});
