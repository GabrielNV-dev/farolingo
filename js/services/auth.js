(function (AG) {
  'use strict';

  const sdk = window.FirebaseSDK;
  const { firebaseConfig } = AG;

  const app = sdk.initializeApp(firebaseConfig);
  const auth = sdk.getAuth(app);
  auth.languageCode = 'pt-BR';

  // O Analytics só funciona com o site publicado (http/https), não abrindo o arquivo direto.
  if (location.protocol.startsWith('http')) {
    sdk
      .isSupported()
      .then((supported) => supported && sdk.getAnalytics(app))
      .catch(() => {});
  }

  const ERROR_MESSAGES = {
    'auth/invalid-email': 'E-mail inválido.',
    'auth/missing-password': 'Digite a senha.',
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-disabled': 'Esta conta foi desativada.',
    'auth/email-already-in-use': 'Já existe uma conta com este e-mail.',
    'auth/weak-password': 'Senha fraca: use pelo menos 6 caracteres.',
    'auth/password-does-not-meet-requirements': 'A senha não atende às regras do projeto.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco e tente de novo.',
    'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de concluir.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups.',
    'auth/operation-not-allowed':
      'Este método de login não está ativado no Firebase (Authentication → Método de login).',
    'auth/configuration-not-found':
      'O Authentication ainda não foi ativado no console do Firebase.',
    'auth/unauthorized-domain':
      'Este endereço não está autorizado no Firebase (Authentication → Configurações → Domínios autorizados).',
    'auth/operation-not-supported-in-this-environment':
      'O login com Google precisa do site publicado (http ou https). Use e-mail e senha.',
  };

  AG.authService = {
    /** O Google exige uma página publicada; abrindo o arquivo direto ele não funciona. */
    canUseGoogle: location.protocol.startsWith('http'),
    currentUser: () => auth.currentUser,
    onChange: (callback) => sdk.onAuthStateChanged(auth, callback),
    signUp: (email, password) => sdk.createUserWithEmailAndPassword(auth, email, password),
    signIn: (email, password) => sdk.signInWithEmailAndPassword(auth, email, password),
    signInWithGoogle: () => sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider()),
    resetPassword: (email) => sdk.sendPasswordResetEmail(auth, email),
    async signOut() {
      // A sessão da sincronização na nuvem não pode passar para a próxima conta.
      localStorage.removeItem('ankiguia_cloud_session_v1');
      await sdk.signOut(auth);
    },
    errorMessage: (error) =>
      ERROR_MESSAGES[error?.code] ||
      `Não foi possível concluir (${error?.code || error?.message}).`,
  };
})((window.AG = window.AG || {}));
