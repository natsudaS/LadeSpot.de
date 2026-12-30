//Hilfsfunktionen Login
    /*
alert("Login-Status: " + sessionStorage.getItem('isLoggedIn'))

if (sessionStorage.getItem('isLoggedIn') === null) {
    sessionStorage.setItem('isLoggedIn', 'false');
}*/

const Auth = {
    isLoggedIn() {
        return sessionStorage.getItem('isLoggedIn') === 'true';
    },
    login() {
        sessionStorage.setItem('isLoggedIn', 'true');
       // alert('Du wurdest angemeldet.')
    },
    logout() {
        sessionStorage.setItem('isLoggedIn', 'false');
        sessionStorage.removeItem('citiesData');
        sessionStorage.removeItem('favoritesMap');
        //alert('Du wurdest abgemeldet.')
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

//Helper-Calls fürs Testen
//Auth.login();
//Auth.logout(); 
