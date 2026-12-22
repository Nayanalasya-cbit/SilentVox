import { useState } from "react";
import { userApi } from "../../api/services";
import { getErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import useRequireLogin from "./useRequireLogin";

export default function SubscribeButton({ channelId, initialSubscribed, onChange }) {
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const requireLogin = useRequireLogin();

  const toggle = async () => {
    if (!requireLogin() || busy) return;
    const next = !subscribed;
    setSubscribed(next);
    setBusy(true);
    try {
      const res = next ? await userApi.subscribe(channelId) : await userApi.unsubscribe(channelId);
      onChange?.(res);
    } catch (err) {
      setSubscribed(!next);
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button className={`btn ${subscribed ? "btn--ghost" : "btn--primary"}`} onClick={toggle} aria-pressed={subscribed}>
      {subscribed ? "Subscribed" : "Subscribe"}
    </button>
  );
}
