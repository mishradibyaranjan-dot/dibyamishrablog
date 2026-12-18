import React from "react";
import { Body, Container, Head, Heading, Html, Link, Preview, Section, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";

interface Props {
  confirmUrl?: string;
}

const Email = ({ confirmUrl = "https://www.dibyamishra.co.in/newsletter" }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Confirm your subscription to Dibya's monthly newsletter</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Text style={eyebrow}>One more step</Text>
          <Heading style={h1}>Confirm your subscription</Heading>
        </Section>
        <Section>
          <Text style={p}>
            Someone asked to subscribe this address to Dibya R. Mishra's monthly newsletter. Confirm
            below to start receiving it. The link works for seven days.
          </Text>
          <Link href={confirmUrl} style={cta}>
            Confirm subscription
          </Link>
          <Text style={small}>
            If this wasn't you, ignore this email. You will not be subscribed and will not hear from
            us again.
          </Text>
        </Section>
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: "Confirm your newsletter subscription",
  displayName: "Newsletter Confirmation",
  previewData: { confirmUrl: "https://www.dibyamishra.co.in/email/confirm?token=example" },
} satisfies TemplateEntry;

const main: React.CSSProperties = {
  backgroundColor: "#ffffff",
  fontFamily: "-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif",
};
const container: React.CSSProperties = { maxWidth: 620, margin: "0 auto", padding: "32px 24px" };
const header: React.CSSProperties = { borderBottom: "1px solid #e5e7eb", paddingBottom: 16, marginBottom: 24 };
const eyebrow: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  color: "#4f46e5",
  letterSpacing: 2,
  textTransform: "uppercase",
  margin: 0,
};
const h1: React.CSSProperties = { fontSize: 26, fontWeight: 800, color: "#0f172a", margin: "8px 0 0" };
const p: React.CSSProperties = { fontSize: 15, color: "#1f2937", lineHeight: 1.65, margin: "12px 0" };
const cta: React.CSSProperties = {
  display: "inline-block",
  marginTop: 8,
  padding: "10px 20px",
  backgroundColor: "#4f46e5",
  color: "#ffffff",
  borderRadius: 8,
  textDecoration: "none",
  fontWeight: 600,
  fontSize: 14,
};
const small: React.CSSProperties = { fontSize: 12, color: "#64748b", marginTop: 20 };
