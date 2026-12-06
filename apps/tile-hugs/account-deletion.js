import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import {
    deleteUser, getAdditionalUserInfo, getAuth, GoogleAuthProvider, inMemoryPersistence,
    OAuthProvider, revokeAccessToken, setPersistence, signInWithPopup, signOut
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {
    doc, getFirestore, serverTimestamp, writeBatch
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-public-config.js';

const language = document.documentElement.lang;
const copy = language === 'ja' ? {
    choose: '削除したいTile Hugsのアカウントに連携した方法を選んでください。',
    connected: '確認したTile Hugsアカウント',
    missing: 'このアカウントにはTile Hugsの連携情報がありません。別のアカウントを選択できます。',
    complete: 'Tile Hugsのアカウントとクラウドセーブを削除しました。',
    failed: '処理を完了できませんでした。もう一度お試しください。繰り返し失敗する場合は、下のサポート窓口をご利用ください。',
    apple: 'Appleアカウントの設定から、Tile Hugsへのアクセスも削除してください。',
} : {
    choose: 'Choose the provider you linked to the Tile Hugs account you want to delete.',
    connected: 'Verified Tile Hugs account',
    missing: 'This account was not linked to Tile Hugs. You can choose a different account.',
    complete: 'Your Tile Hugs account and cloud save have been deleted.',
    failed: 'We could not complete the request. Try again or contact support below if the problem continues.',
    apple: 'You can also remove Tile Hugs access from your Apple Account settings.',
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
await setPersistence(auth, inMemoryPersistence);
const database = getFirestore(app);

const choices = [...document.querySelectorAll('[data-provider]')];
const confirm = document.getElementById('confirm-deletion');
const cancel = document.getElementById('cancel-deletion');
const confirmation = document.getElementById('deletion-confirmation');
const status = document.getElementById('deletion-status');
const appleInstructions = document.getElementById('apple-instructions');
const label = document.getElementById('verified-account');
let selected;

function allowChoices(enabled) {
    choices.forEach(button => { button.disabled = !enabled; });
}
function resetConfirmation() {
    selected = undefined;
    confirmation.hidden = true;
    label.textContent = '';
    allowChoices(true);
}
async function selectProvider(providerId) {
    allowChoices(false);
    const provider = providerId === 'apple.com' ? new OAuthProvider(providerId) : new GoogleAuthProvider();
    if (providerId === 'google.com') provider.setCustomParameters({ prompt: 'select_account' });
    try {
        const result = await signInWithPopup(auth, provider);
        if (getAdditionalUserInfo(result)?.isNewUser) {
            await deleteUser(result.user);
            status.textContent = copy.missing;
            allowChoices(true);
            return;
        }
        selected = {
            user: result.user,
            providerId,
            accessToken: OAuthProvider.credentialFromResult(result)?.accessToken,
        };
        const name = result.user.email ?? result.user.displayName;
        label.textContent = name ? copy.connected + ' — ' + name : copy.connected;
        status.textContent = '';
        confirmation.hidden = false;
        confirm.focus();
    } catch (error) {
        await signOut(auth).catch(() => {});
        resetConfirmation();
        status.textContent = error.code === 'auth/popup-closed-by-user' ? copy.choose : copy.failed;
    }
}
async function deleteAccount() {
    if (!selected || auth.currentUser?.uid !== selected.user.uid) return;
    confirm.disabled = cancel.disabled = true;
    const {user, accessToken, providerId} = selected;
    let revokeManually = providerId === 'apple.com';
    try {
        if (revokeManually && accessToken) {
            try {
                await revokeAccessToken(auth, accessToken);
                revokeManually = false;
            } catch {
                // The account and save can still be deleted if Apple token revocation is unavailable.
            }
        }
        const batch = writeBatch(database);
        batch.delete(doc(database, 'tileHugsSaves', user.uid));
        batch.set(doc(database, 'tileHugsDeletedAccounts', user.uid), {requestedAt: serverTimestamp()});
        await batch.commit();
        await deleteUser(user);
        resetConfirmation();
        allowChoices(false);
        status.textContent = copy.complete;
        appleInstructions.hidden = !revokeManually;
    } catch {
        await signOut(auth).catch(() => {});
        resetConfirmation();
        status.textContent = copy.failed;
    } finally {
        confirm.disabled = cancel.disabled = false;
    }
}
choices.forEach(button => button.addEventListener('click', () => selectProvider(button.dataset.provider)));
confirm.addEventListener('click', deleteAccount);
cancel.addEventListener('click', async () => {
    await signOut(auth).catch(() => {});
    resetConfirmation();
    status.textContent = copy.choose;
});
