import homePreviewRouter from "./homePreview.js";
import userOfferingsRouter from "./userOfferings.js";
import publicChurchNewsRouter from "./publicChurchNews.js";
import adminChurchNewsRouter from "./adminChurchNews.js";
import adminOfferingsRouter from "./adminOfferings.js";
import upcomingEventsRouter from "./upcomingEvents.js";
import adminEventsRouter from "./adminEvents.js";
import accountRouter from "./account.js";
import adminUsersRouter from "./adminUsers.js";

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import servicePerfectingRouter from "./servicePerfecting.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const smtpUser = process.env.SMTP_USER;
const smtpPassword = process.env.SMTP_PASSWORD;
const smtpPort = Number(process.env.SMTP_PORT || 465);
const mailer = smtpUser && smtpPassword
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: smtpPort,
      secure: smtpPort === 465,
      requireTLS: true,
      auth: { user: smtpUser, pass: smtpPassword },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    })
  : null;

app.use(cors({
  origin: [
    "http://localhost:5173",
    "http://localhost:5174"
  ]
}));

app.post("/api/contact", express.json({ limit: "32kb" }), async (req, res) => {
  const readField = (key) => typeof req.body?.[key] === "string" ? req.body[key].trim() : "";
  const name = readField("name");
  const phone = readField("phone");
  const message = readField("message");

  if (!name || name.length > 150 || !phone || phone.length > 32 || !message || message.length > 5000) {
    return res.sendStatus(400);
  }

  if (!mailer) {
    return res.sendStatus(503);
  }

  try {
    await mailer.sendMail({
      from: smtpUser,
      to: "jeeszeeik@gmail.com",
      subject: "Church in KK website contact message",
      text: `Name: ${name}\nPhone: ${phone}\n\n${message}`,
    });
    return res.sendStatus(204);
  } catch (error) {
    console.error("Contact email delivery failed:", error.code || error.name);
    return res.sendStatus(502);
  }
});

const servicePerfecting = servicePerfectingRouter();
app.use("/api/admin/service-perfecting", servicePerfecting.adminRouter);
app.use("/api/service-perfecting", servicePerfecting.publicRouter);

app.use("/api/admin/users", adminUsersRouter());
app.use("/api/admin/events", adminEventsRouter());
app.use("/api/admin/offerings", adminOfferingsRouter());
app.use("/api/admin/church-news", adminChurchNewsRouter());
app.use("/api/home", homePreviewRouter());
app.use("/api/church-news", publicChurchNewsRouter());
app.use("/api/account/offerings", userOfferingsRouter());
app.use("/api/account/events", upcomingEventsRouter());
app.use("/api/account", accountRouter());

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "CIKK Backend is running successfully"
  });
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
