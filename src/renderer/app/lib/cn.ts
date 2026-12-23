import { createCn } from "cn/engine";
import tables from "./cn-tables";

// Built from app.css, so a text-page next to a colour, or over a text-base, merges correctly.
export const cn = createCn(tables);
