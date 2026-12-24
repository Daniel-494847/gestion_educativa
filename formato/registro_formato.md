# Formato obligatorio del registro (extraído de registro.xlsx)

`vista_previa_registro.html` manda en el diseño: celdas combinadas, anchos, altos, colores, bordes, fuentes y texto vertical/horizontal. No rediseñar ni simplificar.
10 pestañas, en este orden, sin Datos generales ni Carátula. Cada una lleva su propio encabezado, también al imprimir. Los estudiantes se ingresan en la página.
Los gráficos de Excel (REG y CENT. TRIM) no salen en la vista previa: implementarlos en la posición del Excel, con los datos calculados.
Las fórmulas listadas definen los cálculos.

## FILIACION
Área: A1:H54 · Orientación: portrait

Anchos (px): A=26, B=57, C=202, D=28, E=89, F=38, G=152, H=86

Filas de estudiantes: 14–54

### Encabezados y textos fijos (celda o combinación)
- A1:H1 "REGISTRO DE DATOS PERSONALES DEL ESTUDIANTE"
- A3:C3 "UNIDAD EDUCATIVA:"
- D3:G3 "OCTAVIO CAMPERO ECHAZÚ II"
- H3:H4 "TOTAL MASCULINO"
- A4:C4 "DIRECTOR(A):"
- D4:G4 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A5:C5 "MAESTRO(A):"
- D5:G5 "LIC. SANTIAGO ROJAS FLORES"
- A6:C6 "NIVEL:"
- D6:G6 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- A7:C7 "AREA:"
- D7:G7 "EDUCACION MUSICAL"
- H7:H8 "TOTAL FEMENINO"
- A8:C8 "GRADO:"
- D8:G8 "2DO"
- A9:C9 "PARALELO:"
- D9:G9 "A"
- A10:C10 "GESTION:"
- A12:A13 "Nº"
- B12:F12 "DATOS DEL ESTUDIANTE"
- G12:H12 "DATOS PADRE/MADRE"
- B13 "NÚMERO DE C.I."
- C13 "APELLIDOS Y NOMBRES"
- D13 "GENERO" (vertical)
- E13 "FECHA DE NACIMIENTO"
- F13 "EDAD" (vertical)
- G13 "APELLIDOS Y NOMBRES"
- H13 "TELEFONO"

### Fórmulas de la primera fila de estudiante
- F14: `=DATEDIF(E14,TODAY(),"Y")`

## ASIST. 1º T.
Área: A1:AR52 · Orientación: portrait

Anchos (px): A=27, B=201, C=17, D=17, E=17, F=17, G=17, H=17, I=17, J=17, K=17, L=17, M=17, N=17, O=17, P=17, Q=17, R=17, S=17, T=17, U=17, V=17, W=17, X=17, Y=17, Z=17, AA=17, AB=17, AC=17, AD=17, AE=17, AF=17, AG=17, AI=23, AK=23, AM=23, AO=23, AP=26

Filas de estudiantes: 12–52

### Encabezados y textos fijos (celda o combinación)
- A1:AP1 "REGISTRO DE ASISTENCIA NIVEL SECUNDARIA COMUNITARIA PRODUCTIVA-2026"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:AC3 "OCTAVIO CAMPERO ECHAZÚ II"
- AD3:AP3 "GRADO:"
- A4:B4 "NIVEL:"
- C4:AC4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- AD4:AM5 "2DO"
- AO4:AP5 "A"
- A5:B5 "DIRECTOR(A):"
- C5:AC5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:AC6 "LIC. SANTIAGO ROJAS FLORES"
- AD6:AP6 "PRIMER TRIMESTRE"
- A7:B7 "CAMPO:"
- C7:AC7 "COMUNIDAD Y SOCIEDAD"
- AD7:AI8 "Del 02 - 02 - 2026"
- AK7:AP8 "Al 08 - 05 - 2026"
- A8:B8 "AREA:"
- C8:AC8 "EDUCACION MUSICAL"
- A10:A11 "N°"
- B10:B11 "APELLIDOS Y NOMBRES"
- C10:AG10 "CONTROL DE ASISTENCIA TRIMESTRAL"
- AI10:AI11 "ASISTIDOS(.)" (vertical)
- AK10:AK11 "LICENCIAS(L)" (vertical)
- AM10:AM11 "FALTAS(F)" (vertical)
- AO10:AO11 "ATRASOS(A)" (vertical)
- AP10:AP11 "TOTAL DIAS" (vertical)
- E11 "03/02/2026" (vertical)
- F11 "10/02/2026" (vertical)
- G11 "17/02/2026" (vertical)
- H11 "24/02/2026" (vertical)
- I11 "03/03/2026" (vertical)
- J11 "10/03/2026" (vertical)
- K11 "17/03/2026" (vertical)
- L11 "24/03/2026" (vertical)
- M11 "31/03/2026" (vertical)
- N11 "07/04/2026" (vertical)
- O11 "14/04/2026" (vertical)
- P11 "21/04/2026" (vertical)
- Q11 "28/04/2026" (vertical)
- R11 "05/05/2026" (vertical)

### Fórmulas de la primera fila de estudiante
- B12: `=FILIACION!C14`
- AH12: `=COUNTIF(C12:AG12,".")`
- AI12: `=IF(AH12>0,SUM(AH12)*1,"")`
- AJ12: `=COUNTIF(C12:AG12,"L")`
- AK12: `=IF(AJ12>0,SUM(AJ12)*1,"")`
- AL12: `=COUNTIF(C12:AG12,"F")`
- AM12: `=IF(AL12>0,SUM(AL12)*1,"")`
- AN12: `=COUNTIF(C12:AG12,"A")`
- AO12: `=IF(AN12>0,SUM(AN12)*1,"")`
- AP12: `=IF(SUM(AI12,AK12,AM12,AO12)>0,SUM((AI12,AK12,AM12,AO12),0),"")`
- AQ12: `=+((AI12/AP12)*100)*0.1`

## REG 1º T.
Área: A1:AG59 · Orientación: portrait

Anchos (px): A=24, B=184, C=21, D=21, E=21, F=21, G=21, H=21, I=21, J=21, K=21, L=21, M=21, N=21, O=21, P=21, Q=21, R=21, S=21, T=21, U=21, V=21, W=21, X=21, Y=21, Z=21, AA=21, AB=29, AD=30, AE=28, AF=28, AG=26

Filas de estudiantes: 19–59

### Encabezados y textos fijos (celda o combinación)
- A1:AG1 "REGISTRO DE  APROVECHAMIENTO - PRIMER TRIMESTRE 2026"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:AA3 "OCTAVIO CAMPERO ECHAZÚ II"
- A4:B4 "NIVEL:"
- C4:AA4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- A5:B5 "DIRECTOR(A):"
- C5:AA5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:AA6 "LIC. SANTIAGO ROJAS FLORES"
- A7:B7 "CAMPO:"
- C7:AA7 "COMUNIDAD Y SOCIEDAD"
- A8:B8 "AREA:"
- C8:AA8 "EDUCACION MUSICAL"
- AB8 "AP."
- A9:B9 "GRADO:"
- C9 "2DO"
- H9 "A"
- AB9 "RE."
- A10 "30"
- A11:A18 "N°"
- B11:B18 "APELLIDOS Y NOMBRES"
- C11:AA11 "ACTIVIDADES EVALUATIVAS"
- AB11:AB18 "AUTOEVALUACIÓN/5%" (vertical)
- AD11:AG12 "PROMEDIO TRIMESTRAL"
- C12:F12 "SER /10%"
- G12:P12 "SABER /45%"
- Q12:AA12 "HACER /40%"
- C13:C18 "ASISTENCIA" (vertical)
- D13:D18 "RESP. Y SOLIDARIDAD" (vertical)
- F13:F18 "PROMEDIO" (vertical)
- G13:G18 "EXAMEN DE CANTO I" (vertical)
- H13:H18 "EXAMEN DE CANTO II" (vertical)
- I13:I18 "EXAMEN ESCRITO I" (vertical)
- J13:J18 "EXAMEN ESCRITO II" (vertical)
- K13:K18 "PART. ENTRADA OCTAVIANA" (vertical)
- P13:P18 "PROMEDIO" (vertical)
- Q13:Q18 "TRABAJO PRACTICO I" (vertical)
- R13:R18 "TRABAJO PRACTICO II" (vertical)
- S13:S18 "TRABAJO PRACTICO III" (vertical)
- T13:T18 "TRABAJO PRACTICO IV" (vertical)
- AA13:AA18 "PROMEDIO" (vertical)
- AD13:AD18 "PROMEDIO TRIM." (vertical)
- AE13:AG18 "SITUACIÓN TRIMESTRAL" (vertical)

### Fórmulas de la primera fila de estudiante
- B19: `=+FILIACION!C14`
- C19: `=IFERROR('ASIST. 1º T.'!AQ12," ")`
- F19: `=IF(SUM(C19:E19)>0,ROUND(AVERAGE(C19:E19)*1,0),"")`
- P19: `=IF(SUM(G19:O19)>0,ROUND(AVERAGE(G19:O19)*1,0),"")`
- AA19: `=IF(SUM(Q19:Z19)>0,ROUND(AVERAGE(Q19:Z19)*1,0),"")`
- AC19: `=IF(AB19>0,SUM(AB19)*1,"")`
- AD19: `=IF(AI19=4,IFERROR(AH19," ")," ")`
- AE19: `=IF(AD19<51,"RETENIDO",IF(AD19<101,"PROMOVIDO",""))`
- AH19: `=IF(SUM(F19,P19,AA19,AB19)>0,SUM((F19,P19,AA19,AB19),0),"")`
- AI19: `=COUNT(F19,P19,AA19,AB19)`

## ASIST. 2º T.
Área: A1:AR52 · Orientación: portrait

Anchos (px): A=27, B=201, C=17, D=17, E=17, F=17, G=17, H=17, I=17, J=17, K=17, L=17, M=17, N=17, O=17, P=17, Q=17, R=17, S=17, T=17, U=17, V=17, W=17, X=17, Y=17, Z=17, AA=17, AB=17, AC=17, AD=17, AE=17, AF=17, AG=17, AI=23, AK=23, AM=23, AO=23, AP=23

Filas de estudiantes: 12–52

### Encabezados y textos fijos (celda o combinación)
- A1:AP1 "REGISTRO DE ASISTENCIA NIVEL SECUNDARIA COMUNITARIA PRODUCTIVA-2026"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:AC3 "OCTAVIO CAMPERO ECHAZÚ II"
- AD3:AP3 "GRADO:"
- A4:B4 "NIVEL:"
- C4:AC4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- AD4:AM5 "2DO"
- AO4:AP5 "A"
- A5:B5 "DIRECTOR(A):"
- C5:AC5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:AC6 "LIC. SANTIAGO ROJAS FLORES"
- AD6:AP6 "SEGUNDO TRIMESTRE"
- A7:B7 "CAMPO:"
- C7:AC7 "COMUNIDAD Y SOCIEDAD"
- AD7:AI8 "Del 11 - 05 - 2026"
- AK7:AP8 "Al 31 - 08 - 2026"
- A8:B8 "AREA:"
- C8:AC8 "EDUCACION MUSICAL"
- A10:A11 "N°"
- B10:B11 "APELLIDOS Y NOMBRES"
- C10:AG10 "CONTROL DE ASISTENCIA TRIMESTRAL"
- AI10:AI11 "ASISTIDOS(.)" (vertical)
- AK10:AK11 "LICENCIAS(L)" (vertical)
- AM10:AM11 "FALTAS(F)" (vertical)
- AO10:AO11 "ATRASOS(A)" (vertical)
- AP10:AP11 "TOTAL DIAS" (vertical)
- D11 "12/05/2026" (vertical)
- E11 "19/05/2026" (vertical)
- F11 "26/05/2026" (vertical)
- G11 "02/06/2026" (vertical)
- H11 "09/06/2026" (vertical)
- I11 "16/06/2026" (vertical)
- J11 "23/06/2026" (vertical)
- K11 "30/06/2026" (vertical)
- L11 "07/07/2026" (vertical)
- M11 "14/07/2026" (vertical)
- N11 "21/07/2026" (vertical)
- O11 "28/07/2026" (vertical)
- P11 "04/08/2026" (vertical)
- Q11 "11/08/2026" (vertical)
- R11 "18/08/2026" (vertical)
- S11 "25/08/2026" (vertical)
- T11 "01/09/2026" (vertical)

### Fórmulas de la primera fila de estudiante
- B12: `=+FILIACION!C14`
- AH12: `=COUNTIF(C12:AG12,".")`
- AI12: `=IF(AH12>0,SUM(AH12)*1,"")`
- AJ12: `=COUNTIF(C12:AG12,"L")`
- AK12: `=IF(AJ12>0,SUM(AJ12)*1,"")`
- AL12: `=COUNTIF(C12:AG12,"F")`
- AM12: `=IF(AL12>0,SUM(AL12)*1,"")`
- AN12: `=COUNTIF(C12:AG12,"A")`
- AO12: `=IF(AN12>0,SUM(AN12)*1,"")`
- AP12: `=IF(SUM(AI12,AK12,AM12,AO12)>0,SUM((AI12,AK12,AM12,AO12),0),"")`
- AQ12: `=+((AI12/AP12)*100)*0.1`

## REG 2º T.
Área: A1:AG59 · Orientación: portrait

Anchos (px): A=24, B=167, C=21, D=21, E=21, F=21, G=21, H=21, I=21, J=21, K=21, L=21, M=21, N=21, O=21, P=21, Q=21, R=21, S=21, T=21, U=21, V=21, W=21, X=21, Y=21, Z=21, AA=21, AB=28, AD=30, AE=28, AF=28, AG=31

Filas de estudiantes: 19–59

### Encabezados y textos fijos (celda o combinación)
- A1:AG1 "REGISTRO DE  APROVECHAMIENTO - SEGUNDO TRIMESTRE 2026"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:AA3 "OCTAVIO CAMPERO ECHAZÚ II"
- A4:B4 "NIVEL:"
- C4:AA4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- A5:B5 "DIRECTOR(A):"
- C5:AA5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:AA6 "LIC. SANTIAGO ROJAS FLORES"
- A7:B7 "CAMPO:"
- C7:AA7 "COMUNIDAD Y SOCIEDAD"
- A8:B8 "AREA:"
- C8:AA8 "EDUCACION MUSICAL"
- AB8 "AP."
- A9:B9 "GRADO:"
- C9 "2DO"
- H9 "A"
- AB9 "RE."
- A10 "30"
- A11:A18 "N°"
- B11:B18 "APELLIDOS Y NOMBRES"
- C11:AA11 "ACTIVIDADES EVALUATIVAS"
- AB11:AB18 "AUTOEVALUACIÓN/5%" (vertical)
- AD11:AG12 "PROMEDIO TRIMESTRAL"
- C12:F12 "SER /10%"
- G12:P12 "SABER /45%"
- Q12:AA12 "HACER /40%"
- C13:C18 "ASISTENCIA" (vertical)
- D13:D18 "RESP. SOLIDARIDAD" (vertical)
- F13:F18 "PROMEDIO" (vertical)
- G13:G18 "EXAMEN DE CANTO I" (vertical)
- H13:H18 "EXAMEN DE CANTO II" (vertical)
- I13:I18 "EXAMEN ESCRITO I" (vertical)
- J13:J18 "EXAMEN ESCRITO II" (vertical)
- P13:P18 "PROMEDIO" (vertical)
- Q13:Q18 "TRABAJO PRACTICO I" (vertical)
- R13:R18 "TRABAJO PRACTICO II" (vertical)
- S13:S18 "TRABAJO PRACTICO III" (vertical)
- T13:T18 "TRABAJO PRACTICO IV" (vertical)
- U13:U18 "TRABAJO PRACTICO V" (vertical)
- AA13:AA18 "PROMEDIO" (vertical)
- AD13:AD18 "PROMEDIO TRIM." (vertical)
- AE13:AG18 "SITUACIÓN TRIMESTRAL" (vertical)

### Fórmulas de la primera fila de estudiante
- B19: `=+FILIACION!C14`
- C19: `=IFERROR('ASIST. 2º T.'!AQ12," ")`
- F19: `=IF(SUM(C19:E19)>0,ROUND(AVERAGE(C19:E19)*1,0),"")`
- P19: `=IF(SUM(G19:O19)>0,ROUND(AVERAGE(G19:O19)*1,0),"")`
- AA19: `=IF(SUM(Q19:Z19)>0,ROUND(AVERAGE(Q19:Z19)*1,0),"")`
- AC19: `=IF(AB19>0,SUM(AB19)*1,"")`
- AD19: `=IF(AI19=4,IFERROR(AH19," ")," ")`
- AE19: `=IF(AD19<51,"RETENIDO",IF(AD19<101,"PROMOVIDO",""))`
- AH19: `=IF(SUM(F19,P19,AA19,AB19)>0,SUM((F19,P19,AA19,AB19),0),"")`
- AI19: `=COUNT(F19,P19,AA19,AB19)`

## ASIST. 3º T.
Área: A1:AR52 · Orientación: portrait

Anchos (px): A=27, B=201, C=17, D=17, E=17, F=17, G=17, H=17, I=17, J=17, K=17, L=17, M=17, N=17, O=17, P=17, Q=17, R=17, S=17, T=17, U=17, V=17, W=17, X=17, Y=17, Z=17, AA=17, AB=17, AC=17, AD=17, AE=17, AF=17, AG=17, AI=23, AK=23, AM=23, AO=23, AP=23

Filas de estudiantes: 12–52

### Encabezados y textos fijos (celda o combinación)
- A1:AP1 "REGISTRO DE ASISTENCIA NIVEL SECUNDARIA COMUNITARIA PRODUCTIVA-2026"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:AC3 "OCTAVIO CAMPERO ECHAZÚ II"
- AD3:AP3 "GRADO:"
- A4:B4 "NIVEL:"
- C4:AC4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- AD4:AM5 "2DO"
- AO4:AP5 "A"
- A5:B5 "DIRECTOR(A):"
- C5:AC5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:AC6 "LIC. SANTIAGO ROJAS FLORES"
- AD6:AP6 "TERCER TRIMESTRE"
- A7:B7 "CAMPO:"
- C7:AC7 "COMUNIDAD Y SOCIEDAD"
- AD7:AI8 "Del 01 - 09 - 2026"
- AK7:AP8 "Al 04 - 12 - 2026"
- A8:B8 "AREA:"
- C8:AC8 "EDUCACION MUSICAL"
- A10:A11 "N°"
- B10:B11 "APELLIDOS Y NOMBRES"
- C10:AG10 "CONTROL DE ASISTENCIA TRIMESTRAL"
- AI10:AI11 "ASISTIDOS(.)" (vertical)
- AK10:AK11 "LICENCIAS(L)" (vertical)
- AM10:AM11 "FALTAS(F)" (vertical)
- AO10:AO11 "ATRASOS(A)" (vertical)
- AP10:AP11 "TOTAL DIAS" (vertical)
- D11 "08/09/2026" (vertical)
- E11 "15/09/2026" (vertical)
- F11 "22/09/2026" (vertical)
- G11 "29/09/2026" (vertical)
- H11 "06/10/2026" (vertical)
- I11 "13/10/2026" (vertical)
- J11 "20/10/2026" (vertical)
- K11 "27/10/2026" (vertical)
- L11 "03/11/2026" (vertical)
- M11 "10/11/2026" (vertical)
- N11 "17/11/2026" (vertical)
- O11 "24/11/2026" (vertical)
- P11 "01/12/2026" (vertical)

### Fórmulas de la primera fila de estudiante
- B12: `=+FILIACION!C14`
- AH12: `=COUNTIF(C12:AG12,".")`
- AI12: `=IF(AH12>0,SUM(AH12)*1,"")`
- AJ12: `=COUNTIF(C12:AG12,"L")`
- AK12: `=IF(AJ12>0,SUM(AJ12)*1,"")`
- AL12: `=COUNTIF(C12:AG12,"F")`
- AM12: `=IF(AL12>0,SUM(AL12)*1,"")`
- AN12: `=COUNTIF(C12:AG12,"A")`
- AO12: `=IF(AN12>0,SUM(AN12)*1,"")`
- AP12: `=IF(SUM(AI12,AK12,AM12,AO12)>0,SUM((AI12,AK12,AM12,AO12),0),"")`
- AQ12: `=+((AI12/AP12)*100)*0.1`

## REG 3º T.
Área: A1:AG59 · Orientación: portrait

Anchos (px): A=24, B=185, C=22, D=21, E=21, F=21, G=21, H=21, I=21, J=21, K=21, L=21, M=21, N=21, O=21, P=21, Q=21, R=21, S=21, T=21, U=21, V=21, W=21, X=21, Y=21, Z=21, AA=21, AB=26, AD=30, AE=28, AF=28, AG=26

Filas de estudiantes: 19–59

### Encabezados y textos fijos (celda o combinación)
- A1:AG1 "REGISTRO DE  APROVECHAMIENTO - TERCER TRIMESTRE 2026"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:AA3 "OCTAVIO CAMPERO ECHAZÚ II"
- A4:B4 "NIVEL:"
- C4:AA4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- A5:B5 "DIRECTOR(A):"
- C5:AA5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:AA6 "LIC. SANTIAGO ROJAS FLORES"
- A7:B7 "CAMPO:"
- C7:AA7 "COMUNIDAD Y SOCIEDAD"
- A8:B8 "AREA:"
- C8:AA8 "EDUCACION MUSICAL"
- AB8 "AP."
- A9:B9 "GRADO:"
- C9 "2DO"
- H9 "A"
- AB9 "RE."
- A10 "30"
- A11:A18 "N°"
- B11:B18 "APELLIDOS Y NOMBRES"
- C11:AA11 "ACTIVIDADES EVALUATIVAS"
- AB11:AB18 "AUTOEVALUACIÓN /5%" (vertical)
- AD11:AG12 "PROMEDIO TRIMESTRAL"
- C12:F12 "SER /10%"
- G12:P12 "SABER /45%"
- Q12:AA12 "HACER /40%"
- C13:C18 "ASISTENCIA" (vertical)
- D13:D18 "RESP. SOLIDARIDAD" (vertical)
- F13:F18 "PROMEDIO" (vertical)
- G13:G18 "EXAMEN DE CANTO I" (vertical)
- H13:H18 "EXAMEN DE CANTO II" (vertical)
- I13:I18 "EXAMEN ESCRITO I" (vertical)
- J13:J18 "EXAMEN ESCRITO II" (vertical)
- P13:P18 "PROMEDIO" (vertical)
- Q13:Q18 "TRABAJO PRACTICO I" (vertical)
- R13:R18 "TRABAJO PRACTICO II" (vertical)
- S13:S18 "TRABAJO PRACTICO III" (vertical)
- T13:T18 "TRABAJO PRACTICO IV" (vertical)
- U13:U18 "TRABAJO PRACTICO V" (vertical)
- AA13:AA18 "PROMEDIO" (vertical)
- AD13:AD18 "PROMEDIO TRIM." (vertical)
- AE13:AG18 "SITUACIÓN TRIMESTRAL" (vertical)

### Fórmulas de la primera fila de estudiante
- B19: `=+FILIACION!C14`
- C19: `=IFERROR('ASIST. 3º T.'!AQ12," ")`
- F19: `=IF(SUM(C19:E19)>0,ROUND(AVERAGE(C19:E19)*1,0),"")`
- P19: `=IF(SUM(G19:O19)>0,ROUND(AVERAGE(G19:O19)*1,0),"")`
- AA19: `=IF(SUM(Q19:Z19)>0,ROUND(AVERAGE(Q19:Z19)*1,0),"")`
- AC19: `=IF(AB19>0,SUM(AB19)*1,"")`
- AD19: `=IF(AI19=4,IFERROR(AH19," ")," ")`
- AE19: `=IF(AD19<51,"RETENIDO",IF(AD19<101,"PROMOVIDO",""))`
- AH19: `=IF(SUM(F19,P19,AA19,AB19)>0,SUM((F19,P19,AA19,AB19),0),"")`
- AI19: `=COUNT(F19,P19,AA19,AB19)`

## CENT. TRIM
Área: A1:U54 · Orientación: portrait

Anchos (px): A=28, B=189, C=26, D=26, E=26, F=26, G=26, H=26, I=26, J=26, K=26, L=26, M=26, N=26, O=26, P=26, Q=26, R=26, S=31, T=31, U=42

Filas de estudiantes: 14–54

### Encabezados y textos fijos (celda o combinación)
- A1:U1 "CENTRALIZADOR DE CALIFICACIONES TRIMESTRAL"
- A3:B3 "UNIDAD EDUCATIVA:"
- C3:O3 "OCTAVIO CAMPERO ECHAZÚ II"
- A4:B4 "NIVEL:"
- C4:O4 "SECUNDARIA COMUNITARIA PRODUCTIVA"
- S4:U4 "APROBADO"
- A5:B5 "DIRECTOR(A):"
- C5:O5 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- A6:B6 "MAESTRO(A):"
- C6:O6 "LIC. SANTIAGO ROJAS FLORES"
- A7:B7 "CAMPO:"
- C7:O7 "COMUNIDAD Y SOCIEDAD"
- S7:U7 "REPROBADO"
- B8 "AREA:"
- C8:O8 "EDUCACION MUSICAL"
- A9:B9 "GRADO:"
- C9 "2DO"
- F9 "A"
- A11:A13 "Nº"
- B11:B13 "APELLIDOS Y NOMBRES"
- C11:G11 "1º TRIMESTRE"
- H11:L11 "2º TRIMESTRE"
- M11:Q11 "3º TRIMESTRE"
- R11:R13 "PROM. ANUAL" (vertical)
- S11:U13 "OBSERVACIONES" (vertical)
- C12:E12 "EV. MAESTRO/A"
- F12 "EV. EST."
- G12:G13 "PROMEDIO" (vertical)
- H12:J12 "EV. MAESTRO/A"
- K12 "EV. EST."
- L12:L13 "PROMEDIO" (vertical)
- M12:O12 "EV. MAESTRO/A"
- P12 "EV. EST."
- Q12:Q13 "PROMEDIO" (vertical)
- C13 "SER" (vertical)
- D13 "SABER" (vertical)
- E13 "HACER" (vertical)
- F13 "AUTOEVAL." (vertical)
- H13 "SER" (vertical)
- I13 "SABER" (vertical)
- J13 "HACER" (vertical)
- K13 "AUTOEVAL." (vertical)
- M13 "SER" (vertical)
- N13 "SABER" (vertical)
- O13 "HACER" (vertical)
- P13 "AUTOEVAL." (vertical)

### Fórmulas de la primera fila de estudiante
- B14: `=+FILIACION!C14`
- C14: `=+'REG 1º T.'!F19`
- D14: `=+'REG 1º T.'!P19`
- E14: `=+'REG 1º T.'!AA19`
- F14: `=+'REG 1º T.'!AC19`
- G14: `=+'REG 1º T.'!AD19`
- H14: `=+'REG 2º T.'!F19`
- I14: `=+'REG 2º T.'!P19`
- J14: `=+'REG 2º T.'!AA19`
- K14: `=+'REG 2º T.'!AC19`
- L14: `=+'REG 2º T.'!AD19`
- M14: `=+'REG 3º T.'!F19`
- N14: `=+'REG 3º T.'!P19`
- O14: `=+'REG 3º T.'!AA19`
- P14: `=+'REG 3º T.'!AC19`
- Q14: `=+'REG 3º T.'!AD19`
- R14: `=IF(W14=3,IFERROR(V14," ")," ")`
- S14: `=IF(R14<51,"RETENIDO/A",IF(R14<101,"PROMOVIDO/A"," "))`
- V14: `=IF(SUM(G14,L14,Q14)>0,ROUND(AVERAGE(G14,L14,Q14)*1,0),"")`
- W14: `=COUNT(G14,L14,Q14)`

## CENT. ANUAL
Área: A1:M60 · Orientación: portrait

Anchos (px): A=26, B=86, C=69, D=69, E=69, F=54, G=54, H=54, I=54, J=37, K=37, L=37, M=37

Filas de estudiantes: 6–46

### Encabezados y textos fijos (celda o combinación)
- A1:K1 "CENTRALIZADOR ANUAL TRIMESTRALIZADO-GESTION 2026"
- A2:B2 "MAESTRO(A):"
- C2:E2 "LIC. SANTIAGO ROJAS FLORES"
- F2:K4 "EVALUACIÓN"
- A3:B3 "GRADO:"
- C3:D3 "2DO"
- E3 "A"
- A4:B4 "AREA:"
- C4:E4 "EDUCACION MUSICAL"
- A5 "N°"
- B5:D5 "APELLIDOS Y NOMBRES"
- E5 "GENERO"
- F5 "1er. TRIM."
- G5 "2do. TRIM."
- H5 "3er. TRIM."
- I5 "PROM. ANUAL"
- J5:M5 "OBSERVACIONES"
- A47:E47 "PROMEDIO"

### Fórmulas de la primera fila de estudiante
- B6: `=+FILIACION!C14`
- E6: `=FILIACION!D14`
- F6: `=+'CENT. TRIM'!G14`
- G6: `=+'CENT. TRIM'!L14`
- H6: `=+'CENT. TRIM'!Q14`
- I6: `=IF(O6=3,IFERROR(N6," ")," ")`
- J6: `=IF(I6<50.499,"RETENIDO/A",IF(I6<101,"PROMOVIDO/A",""))`
- N6: `=+'CENT. TRIM'!R14`
- O6: `=COUNT(F6,G6,H6)`

## ESTADISTICAS
Área: A1:M81 · Orientación: portrait

Anchos (px): A=56, B=56, C=56, D=56, E=56, F=56, G=56, H=56, I=56, J=56, K=56, L=56, M=56

Filas de estudiantes: -–-

### Encabezados y textos fijos (celda o combinación)
- A1:M1 "ESTADÍSTICAS"
- C3:E3 "UNIDAD EDUCATIVA:"
- F3:M3 "OCTAVIO CAMPERO ECHAZÚ II"
- C4:E4 "DIRECTOR(A):"
- F4:M4 "LIC. CLAUDIO E. FERNANDEZ VILLA"
- C5:E5 "MAESTRO(A):"
- F5:M5 "LIC. SANTIAGO ROJAS FLORES"
- C6:E6 "CAMPO:"
- F6:M6 "COMUNIDAD Y SOCIEDAD"
- C7:E7 "AREA:"
- F7:M7 "EDUCACION MUSICAL"
- C8:E8 "GRADO:"
- F8:G8 "2DO"
- H8 "A"
- C9:E9 "GESTION:"
- A54:M54 "PORCENTAJE DE TEMAS AVANZADAS"
- A55:B56 "TEMAS PROG. ANUAL"
- C55:E55 "TEMAS PROGRAMADOS"
- F55:K55 "TEMAS AVANZADOS"
- L55:M55 "TOTALES"
- C56 "1º TRIM."
- D56 "2º TRIM."
- E56 "3º TRIM."
- F56 "1º TRIM."
- G56 "%"
- H56 "2º TRIM."
- I56 "%"
- J56 "3º TRIM."
- K56 "%"
- L56 "Nº TEM."
- M56 "%"
- A57:B57 "9"
- C57 "3"
- D57 "3"
- E57 "3"
- F57 "3"
- H57 "3"
- J57 "3"
- A59:M59 "PORCENTAJE DE PROMOVIDOS Y RETENIDOS"
- A60:B61 "TRIMESTRES"
- C60:E60 "EST. EFECTIVOS"
- F60:I60 "EST. PROMOVIDOS"
- J60:M60 "EST. RETENIDOS"
- C61 "M"
- D61 "F"
- E61 "T"
- F61 "M"
- G61 "F"
- H61 "T"
- I61 "%"
- J61 "M"
- K61 "F"
- L61 "T"
- M61 "%"
- A62:B62 "1º TRIM."
- A63:B63 "2º TRIM."
- A64:B64 "3º TRIM."
- A65:B65 "ANUAL"
- A68:M68 "APROVECHAMIENTO"
- A69:C69 "PRIMER TRIMESTRE"
- D69:F69 "SEGUNDO TRIMESTRE"
- G69:I69 "TERCER TRIMESTRE"
- J69:M69 "PROMEDIO ANUAL"
- A70:C70 "81"
