const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

dotenv.config();

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});


// Render's free plan blocks SMTP, so when BREVO_API_KEY is set we send over HTTPS instead.
// Without BREVO_API_KEY it falls back to the original Gmail/Nodemailer behaviour.
const sendMail = async ({ to, subject, html }) => {
    if (process.env.BREVO_API_KEY) {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
            method: 'POST',
            headers: {
                'api-key': process.env.BREVO_API_KEY,
                'content-type': 'application/json',
                accept: 'application/json'
            },
            body: JSON.stringify({
                sender: { email: process.env.EMAIL_USER, name: 'EventHive' },
                to: [{ email: to }],
                subject,
                htmlContent: html
            })
        });
        if (!res.ok) {
            throw new Error(`Brevo API ${res.status}: ${await res.text()}`);
        }
        return;
    }
    await transporter.sendMail({ from: process.env.EMAIL_USER, to, subject, html });
};

const createEmailError = (message, error) => {
    const emailError = new Error(message);
    emailError.code = 'EMAIL_SEND_FAILED';
    emailError.cause = error;
    return emailError;
};

const sendBookingEmail = async (userEmail, userName, eventTitle) => {
    try {
        const mailOptions = {
            to: userEmail,
            subject: `Booking Confirmed: ${eventTitle}`,
            html: `
        <h2>Hi ${userName}!</h2>
        <p>Your booking for the event <strong>${eventTitle}</strong> is successfully confirmed.</p>
        <p>Thank you for choosing Eventora.</p>
      `
        };
        await sendMail(mailOptions);
        console.log('Email sent successfully to', userEmail);
    } catch (error) {
        console.error('Error sending email:', error);
    }
};

const sendOTPEmail = async (userEmail, otp, type) => {
    try {
        const title = type === 'account_verification' ? 'Verify your Eventora Account' : 'Eventora Booking Verification';
        const msg = type === 'account_verification'
            ? 'Please use the following OTP to verify your new Eventora account.'
            : 'Please use the following OTP to verify and confirm your event booking.';

        const mailOptions = {
            to: userEmail,
            subject: title,
            html: `
                <div style="font-family: Arial, sans-serif; text-align: center; padding: 20px;">
                    <h2 style="color: #111;">${title}</h2>
                    <p style="color: #555; font-size: 16px;">${msg}</p>
                    <div style="margin: 20px auto; padding: 15px; font-size: 24px; font-weight: bold; background: #f4f4f4; width: max-content; letter-spacing: 5px;">
                        ${otp}
                    </div>
                    <p style="color: #999; font-size: 12px;">This code expires in 5 minutes. If you didn't request this, please ignore this email.</p>
                </div>
            `
        };
        await sendMail(mailOptions);
        console.log(`OTP sent to ${userEmail} for ${type}`);
    } catch (error) {
        console.error('Error sending OTP email:', {
            to: userEmail,
            type,
            code: error.code,
            response: error.response,
            message: error.message
        });
        throw createEmailError('OTP email could not be sent', error);
    }
};

module.exports = { sendBookingEmail, sendOTPEmail };