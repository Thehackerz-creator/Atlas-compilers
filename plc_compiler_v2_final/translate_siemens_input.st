(*  Target  : Siemens TIA Portal (S7-1200/1500)               *)
ORGANIZATION_BLOCK OB1
TITLE = 'Main Program'
VERSION : '0.1'

(* === Variable Declarations === *)
VAR
    (* VAR_INPUT *) SWITCH AT %I0.0 : BOOL;  (* Physical Input *)
    _TIMER_0 AT T0 : TON;  (* Timer On-Delay #0 *)
END_VAR

_TIMER_0(IN := SWITCH = TRUE, PT := T#5000ms);
IF _TIMER_0.Q THEN
END_IF;
END_ORGANIZATION_BLOCK
