IF temp >= 80 THEN alarm = ON ELSE alarm = OFF END
IF temp >= 80 THEN light = ON ELSE light = OFF END
WHILE system_active = ON DO
  IF pressure >= 10 THEN valve = OFF ELSE valve = ON END
END
CASE mode OF
  1: motor = ON
  DEFAULT: motor = OFF
END_CASE
