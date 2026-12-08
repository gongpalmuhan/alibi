type NicknameFieldProps = {
  value: string;
  onChange: (value: string) => void;
  id?: string;
};

export const NICKNAME_MAX_LENGTH = 40;

export const NicknameField = ({ value, onChange, id = "nickname" }: NicknameFieldProps) => (
  <label className="field" htmlFor={id}>
    <span>닉네임</span>
    <input
      id={id}
      value={value}
      maxLength={NICKNAME_MAX_LENGTH}
      autoComplete="nickname"
      placeholder="다른 사람에게 보일 이름"
      onChange={(event) => onChange(event.target.value)}
      required
    />
  </label>
);
