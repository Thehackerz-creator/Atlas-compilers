/// Boiler startup interlock
MAX_TEMP = 95
VAR_INPUT temp IN celsius END_VAR
VAR_OUTPUT alarm : BOOL END_VAR
IF temp >= MAX_TEMP THEN alarm = ON ELSE alarm = OFF END
USE boiler_startup_sequence
