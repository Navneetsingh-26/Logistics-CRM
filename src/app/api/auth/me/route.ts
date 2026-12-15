import { NextResponse } from "next/server";
import { ROLES } from "@/lib/constants";
import { api } from "@/lib/http";

export const GET = api([...ROLES], async ({ user }) => NextResponse.json({ user }));
