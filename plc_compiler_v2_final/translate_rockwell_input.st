(*  Target  : Rockwell Studio 5000 (AOI)                      *)
(* Add-On Instruction (AOI) Block *)
ROUTINE MainRoutine

(* === Variable Declarations === *)
VAR
    (* VAR_OUTPUT *) MOTOR AT O:0/3 : BOOL;  (* Physical Output *)
    _TIMER_1 : TIMER;  (* T4:1 *)
END_VAR

TON(_TIMER_1, MOTOR = TRUE, T#2000ms);
IF _TIMER_1.DN THEN
END_IF;
END_ROUTINE
