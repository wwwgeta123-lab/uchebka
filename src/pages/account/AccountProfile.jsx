import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { useAuth } from "../../auth.jsx";

export default function AccountProfile() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState({ nickname: "", email: "", phone: "" });
  const [profileState, setProfileState] = useState({ loading: false, errors: [], message: "" });
  const [password, setPassword] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [passwordState, setPasswordState] = useState({ loading: false, errors: [], message: "" });

  useEffect(() => {
    setProfile({ nickname: user.nickname, email: user.email, phone: user.phone });
  }, [user]);

  const updateProfile = (field) => (event) =>
    setProfile((current) => ({ ...current, [field]: event.target.value }));
  const updatePassword = (field) => (event) =>
    setPassword((current) => ({ ...current, [field]: event.target.value }));

  async function saveProfile(event) {
    event.preventDefault();
    setProfileState({ loading: true, errors: [], message: "" });
    try {
      const data = await api.auth.updateProfile(profile);
      updateUser(data.user);
      setProfileState({ loading: false, errors: [], message: "Профиль сохранён" });
    } catch (error) {
      setProfileState({
        loading: false,
        errors: error.details.length ? error.details : [error.message],
        message: "",
      });
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    if (password.newPassword !== password.confirm) {
      setPasswordState({ loading: false, errors: ["Новые пароли не совпадают"], message: "" });
      return;
    }
    setPasswordState({ loading: true, errors: [], message: "" });
    try {
      const data = await api.auth.changePassword({
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
      });
      setPassword({ currentPassword: "", newPassword: "", confirm: "" });
      setPasswordState({ loading: false, errors: [], message: data.message });
    } catch (error) {
      setPasswordState({
        loading: false,
        errors: error.details.length ? error.details : [error.message],
        message: "",
      });
    }
  }

  return (
    <>
      <div className="account-head">
        <p className="eyebrow">Личный кабинет</p>
        <h1 className="account-title">Профиль</h1>
        <p className="account-subtitle">
          Контакты нужны администратору, чтобы подтвердить бронь или участие в турнире.
        </p>
      </div>

      <div className="account-columns">
        <section className="account-panel">
          <div className="account-panel__head">
            <h2 className="account-panel__title">Личные данные</h2>
          </div>
          <form className="form account-form" onSubmit={saveProfile} noValidate>
            <div className="field">
              <label htmlFor="profile-nickname">Никнейм</label>
              <input
                className="input"
                id="profile-nickname"
                value={profile.nickname}
                onChange={updateProfile("nickname")}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-email">Почта</label>
              <input
                className="input"
                id="profile-email"
                type="email"
                value={profile.email}
                onChange={updateProfile("email")}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-phone">Телефон</label>
              <input
                className="input"
                id="profile-phone"
                type="tel"
                value={profile.phone}
                onChange={updateProfile("phone")}
                required
              />
            </div>

            {profileState.errors.length > 0 && (
              <ul className="form__errors">
                {profileState.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}
            {profileState.message && (
              <p className="form__note is-visible" role="status">
                {profileState.message}
              </p>
            )}

            <button
              className="btn btn--primary"
              type="submit"
              disabled={profileState.loading}
            >
              {profileState.loading ? "Сохраняем…" : "Сохранить профиль"}
            </button>
          </form>
        </section>

        <section className="account-panel">
          <div className="account-panel__head">
            <h2 className="account-panel__title">Смена пароля</h2>
          </div>
          <form className="form account-form" onSubmit={savePassword} noValidate>
            <div className="field">
              <label htmlFor="profile-current">Текущий пароль</label>
              <input
                className="input"
                id="profile-current"
                type="password"
                autoComplete="current-password"
                value={password.currentPassword}
                onChange={updatePassword("currentPassword")}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-new">Новый пароль</label>
              <input
                className="input"
                id="profile-new"
                type="password"
                autoComplete="new-password"
                value={password.newPassword}
                onChange={updatePassword("newPassword")}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="profile-confirm">Повторите новый пароль</label>
              <input
                className="input"
                id="profile-confirm"
                type="password"
                autoComplete="new-password"
                value={password.confirm}
                onChange={updatePassword("confirm")}
                required
              />
            </div>

            {passwordState.errors.length > 0 && (
              <ul className="form__errors">
                {passwordState.errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}
            {passwordState.message && (
              <p className="form__note is-visible" role="status">
                {passwordState.message}
              </p>
            )}

            <button
              className="btn btn--ghost"
              type="submit"
              disabled={passwordState.loading}
            >
              {passwordState.loading ? "Обновляем…" : "Сменить пароль"}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
