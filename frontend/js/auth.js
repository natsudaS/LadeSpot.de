// Login-Status im Browser: sessionStorage speichert token und user.
// Der Login-Status gilt nur, solange das Token vorhanden und nicht abgelaufen ist.

const Auth = {
    TOKEN_KEY: 'token',
    USER_KEY: 'user',

    //Payload des JWT lesen (base64url), nur für Anzeige/Prüfung von exp – kein Sicherheitscheck
    _decodeToken(token) {
        try {
            const part = token.split('.')[1];
            if (!part) return null;
            const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
            const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
            return JSON.parse(decodeURIComponent(escape(atob(padded))));
        } catch (err) {
            return null;
        }
    },

    getToken() {
        const token = sessionStorage.getItem(this.TOKEN_KEY);
        if (!token) return null;
        const payload = this._decodeToken(token);
        if (!payload || (payload.exp && payload.exp * 1000 <= Date.now())) {
            this.clearSession();
            return null;
        }
        return token;
    },

    getUser() {
        try {
            return JSON.parse(sessionStorage.getItem(this.USER_KEY));
        } catch (err) {
            return null;
        }
    },

    isLoggedIn() {
        return this.getToken() !== null;
    },

    //Nach erfolgreichem Login: Token und User speichern
    //merkt sich, dass die Karte beim Weiterleiten auf die Heimatstadt zoomen soll
    login(token, user) {
        sessionStorage.setItem(this.TOKEN_KEY, token);
        sessionStorage.setItem(this.USER_KEY, JSON.stringify(user));
        sessionStorage.setItem('zoomToHomeCity', '1');
    },

    //Token, User und Caches löschen (auch bei abgelaufener Sitzung)
    clearSession() {
        sessionStorage.removeItem(this.TOKEN_KEY);
        sessionStorage.removeItem(this.USER_KEY);
        sessionStorage.removeItem('citiesData');
        sessionStorage.removeItem('favoritesMap');
    },

    logout() {
        this.clearSession();
        location.reload();
    }
};

function logout(e) {
    e.preventDefault();
    Auth.logout();
}

//Navigation anpassen, bei jedem reload
document.addEventListener("DOMContentLoaded", () => {
    const loggedIn = Auth.isLoggedIn();
    document.getElementById("logout-button")?.classList.toggle("d-none", !loggedIn);
    document.getElementById("login-button")?.classList.toggle("d-none", loggedIn);
});
