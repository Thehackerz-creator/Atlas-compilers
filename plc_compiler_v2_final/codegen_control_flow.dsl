WHILE system_active = ON DO
  IF temp >= 95 THEN cooling = ON ELSE cooling = OFF END
END
CASE mode OF
  1: motor = ON; fan = OFF
  DEFAULT: motor = OFF; fan = OFF
END_CASE
