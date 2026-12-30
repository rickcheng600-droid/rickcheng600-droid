(* Structured Text example for an offline runtime only.
   One stored input sample per invocation. No physical I/O.
   Invoke once with Reset = TRUE, then 16 times with Reset = FALSE.
   Keep the same instance. Index is zero-based after the first sample. *)
FUNCTION_BLOCK FB_PulseReplay
VAR_INPUT
    Reset : BOOL;
END_VAR
VAR_OUTPUT
    Index : INT;
    Sample : BOOL;
    Rising : BOOL;
    Count : INT;
    Done : BOOL;
END_VAR
VAR
    Pattern : ARRAY[0..15] OF BOOL := [
        TRUE, FALSE, TRUE, FALSE, FALSE, TRUE, FALSE, TRUE,
        TRUE, FALSE, TRUE, TRUE, FALSE, TRUE, TRUE, FALSE
    ];
    Previous : BOOL;
    NextIndex : INT;
END_VAR

IF Reset THEN
    Index := -1;
    NextIndex := 0;
    Previous := FALSE;
    Sample := FALSE;
    Rising := FALSE;
    Count := 0;
    Done := FALSE;
ELSIF NextIndex < 16 THEN
    Index := NextIndex;
    Sample := Pattern[Index];
    Rising := Sample AND NOT Previous;
    IF Rising THEN
        Count := Count + 1;
    END_IF;
    Previous := Sample;
    NextIndex := NextIndex + 1;
    Done := (NextIndex = 16);
ELSE
    Rising := FALSE;
END_IF;
END_FUNCTION_BLOCK
