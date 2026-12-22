# Astro Sky App emails for Supabase Auth (Authentication > Emails > Templates). Run: python3 mail/build.py
import os
APP='https://astroapp.astromauritius.com/'
def mail(pre,title,text,btn,typ,note):
    link=f'{APP}?token_hash={{{{ .TokenHash }}}}&type={typ}'
    F="font-family:Montserrat,'Segoe UI',Helvetica,Arial,sans-serif"; H="font-family:'League Spartan',Montserrat,'Segoe UI',Helvetica,Arial,sans-serif"
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>{title}</title>
<style>@import url('https://fonts.googleapis.com/css2?family=League+Spartan:wght@600&family=Montserrat:wght@400;600&display=swap');</style></head>
<body style="margin:0;padding:0;background:#011124">
<div style="display:none;max-height:0;overflow:hidden;color:#011124">{pre}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#011124" style="background:#011124"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td align="center" style="padding:0 0 22px"><img src="{APP}assets/mail/logo.png" width="150" alt="Astro Sky App" style="display:block;border:0;width:150px;height:auto;{H};font-size:26px;font-weight:600;color:#F09D51"></td></tr>
<tr><td bgcolor="#0A1C33" style="background:#0A1C33;border:1px solid #21324A;border-radius:24px;padding:30px 24px;text-align:center">
<h1 style="margin:0 0 12px;{H};font-size:23px;line-height:1.2;font-weight:600;color:#FFFFFF">{title}</h1>
<p style="margin:0 0 24px;{F};font-size:15px;line-height:1.6;color:#C4C8D2">{text}</p>
<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" bgcolor="#F09D51" style="background:#F09D51;border-radius:26px"><a href="{link}" style="display:inline-block;padding:16px 30px;{F};font-size:16px;font-weight:600;line-height:20px;color:#011124;text-decoration:none;border-radius:26px">{btn}</a></td></tr></table>
<p style="margin:24px 0 0;{F};font-size:13px;line-height:1.6;color:#A9AFBC">{note}</p>
</td></tr>
<tr><td align="center" style="padding:22px 10px 0;{F};font-size:12px;line-height:1.7;color:#A9AFBC">Button not working? Copy this address into your browser:<br><a href="{link}" style="color:#F09D51;word-break:break-all">{link}</a></td></tr>
<tr><td align="center" style="padding:20px 10px 0;{F};font-size:12px;line-height:1.7;color:#A9AFBC">Astro Sky App · developed by <span style="color:#F09D51;font-weight:600">Astro Mauritius</span><br><a href="https://www.astromauritius.com" style="color:#C4C8D2;text-decoration:none">www.astromauritius.com</a><br><a href="mailto:hello@astromauritius.com" style="color:#C4C8D2;text-decoration:none">hello@astromauritius.com</a></td></tr>
</table></td></tr></table></body></html>
'''
M={'confirm-signup':mail('One tap and your account is ready.','Welcome to Astro Sky App','Click on the button below to activate your account on Astro Sky App.','Activate my account','email','You received this email because this address was used to create an account. If it was not you, simply ignore it.'),
'reset-password':mail('Choose a new password for your account.','Reset your password','Click on the button below to choose a new password for your Astro Sky App account.','Choose a new password','recovery','If you did not ask for this, ignore this email. Your password stays the same.'),
'change-email':mail('Confirm your new email address.','Confirm your new email','Click on the button below to use this address with your Astro Sky App account.','Confirm my new email','email_change','If you did not ask for this, ignore this email.')}
d=os.path.dirname(os.path.abspath(__file__))
for k,v in M.items(): open(f'{d}/{k}.html','w').write(v)
