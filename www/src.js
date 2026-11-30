import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';

const $ = (id) => document.getElementById(id);

let verificationId = null;
let sending = false;

function message(id, text, error = false) {
  $(id).textContent = text;
  $(id).style.color = error ? '#d93025' : '#087e68';
}

function setLoading(button, loading, normalText) {
  button.disabled = loading;
  button.textContent = loading ? 'يرجى الانتظار...' : normalText;
}

function showSuccess() {
  $('phoneScreen').style.display = 'none';
  $('codeScreen').style.display = 'block';
  $('codeScreen').innerHTML = `
    <div style="text-align:center;padding:20px 0">
      <div style="font-size:55px">✅</div>
      <h2 style="color:#087e68">تم التحقق بنجاح</h2>
      <p>تم تسجيل دخولك إلى Wasly بنجاح.</p>
      <p>الخطوة التالية هي تجهيز ملفك الشخصي.</p>
    </div>
  `;
}

async function setupListeners() {
  await FirebaseAuthentication.addListener('phoneCodeSent', (event) => {
    verificationId = event.verificationId;
    $('phoneScreen').style.display = 'none';
    $('codeScreen').style.display = 'block';
    message('codeMessage', 'تم إرسال رمز التحقق. افحص رسائلك.');
  });

  await FirebaseAuthentication.addListener('phoneVerificationCompleted', () => {
    showSuccess();
  });

  await FirebaseAuthentication.addListener('phoneVerificationFailed', (event) => {
    sending = false;
    setLoading($('send'), false, 'إرسال رمز التحقق');
    message('message', event.message || 'تعذر التحقق من رقم الهاتف.', true);
  });
}

$('send').addEventListener('click', async () => {
  if (sending) return;

  if (!Capacitor.isNativePlatform()) {
    message('message', 'افتح تطبيق Wasly المثبت على أندرويد.', true);
    return;
  }

  const country = $('country').value;
  let number = $('phone').value.replace(/\D/g, '');

  if (number.startsWith('0')) number = number.slice(1);

  if (number.length < 7 || number.length > 12) {
    message('message', 'تحقق من رقم الهاتف الذي أدخلته.', true);
    return;
  }

  const phoneNumber = country + number;

  sending = true;
  setLoading($('send'), true, 'إرسال رمز التحقق');
  message('message', 'جارٍ طلب إرسال رمز التحقق...');

  try {
    await FirebaseAuthentication.signInWithPhoneNumber({
      phoneNumber,
      timeout: 60
    });
  } catch (error) {
    sending = false;
    setLoading($('send'), false, 'إرسال رمز التحقق');
    message('message', error.message || 'فشل إرسال الرمز. حاول مرة أخرى.', true);
  }
});

$('verify').addEventListener('click', async () => {
  const code = $('code').value.trim();

  if (!verificationId) {
    message('codeMessage', 'اطلب رمز تحقق جديداً أولاً.', true);
    return;
  }

  if (!/^\d{6}$/.test(code)) {
    message('codeMessage', 'أدخل رمز التحقق المكوّن من 6 أرقام.', true);
    return;
  }

  setLoading($('verify'), true, 'تأكيد الرمز');

  try {
    await FirebaseAuthentication.confirmVerificationCode({
      verificationId,
      verificationCode: code
    });
    showSuccess();
  } catch (error) {
    message('codeMessage', error.message || 'الرمز غير صحيح أو انتهت صلاحيته.', true);
  } finally {
    if ($('verify')) {
      setLoading($('verify'), false, 'تأكيد الرمز');
    }
  }
});

$('back').addEventListener('click', () => {
  $('codeScreen').style.display = 'none';
  $('phoneScreen').style.display = 'block';
  verificationId = null;
  $('code').value = '';
  message('message', '');
});

setupListeners().catch((error) => {
  message('message', 'تعذر تشغيل تسجيل الدخول: ' + error.message, true);
});
