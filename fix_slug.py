import pathlib

base = pathlib.Path('d:/PROYECTOS/Sistema_Educativo')

# 1. datos.service.ts - eliminar funcion slug privada y actualizar llamada
p = base / 'src/app/core/services/datos.service.ts'
c = p.read_text()
c = c.replace('const id = `${this.slug(datos.area)}_${datos.trimestre}`;', 'const id = `${slug(datos.area)}_${datos.trimestre}`;')
# Eliminar la función privada completa
start = c.find('  private slug(valor: string): string {')
end = c.find('  observarDocumento', start)
if start != -1 and end != -1:
    c = c[:start] + c[end:]
    p.write_text(c)
    print('datos.service.ts: OK')
else:
    print('datos.service.ts: no se encontro el bloque de slug')

# 2. evaluacion.component.ts - eliminar funcion slug privada y actualizar llamada
p = base / 'src/app/features/evaluacion/evaluacion.component.ts'
c = p.read_text()
c = c.replace('${this.slug(area)}_${trimestre}', '${slug(area)}_${trimestre}')
start = c.find('  private slug(area: string): string {')
end = c.find('}', start)
# Encontrar el cierre correcto (despues de la ultima linea de la func)
# Buscar el siguiente '}' que cierra la clase o metodo
if start != -1:
    # Buscar el cierre de la funcion (despues de .replace(/^_|_$/g, '');)
    marca = '.replace(/^_|_$/g, \'\');'
    pos = c.find(marca, start)
    if pos != -1:
        fin_func = c.find('}', pos)
        if fin_func != -1:
            c = c[:start] + c[fin_func+1:]
            p.write_text(c)
            print('evaluacion.component.ts: OK')
        else:
            print('evaluacion.component.ts: no se encontro cierre de funcion')
    else:
        print('evaluacion.component.ts: no se encontro marca de cierre')
else:
    print('evaluacion.component.ts: no se encontro funcion slug')

# 3. informes.component.ts - eliminar funcion slug privada y actualizar llamada
p = base / 'src/app/features/informes/informes.component.ts'
c = p.read_text()
# Buscar llamadas a this.slug
c = c.replace('this.slug(area)', 'slug(area)')
start = c.find('  private slug(area: string): string {')
if start != -1:
    marca = '.replace(/^_|_$/g, \'\');'
    pos = c.find(marca, start)
    if pos != -1:
        fin_func = c.find('}', pos)
        if fin_func != -1:
            # El archivo termina con esta funcion, asi que solo quitamos desde start hasta el final
            c = c[:start]
            p.write_text(c)
            print('informes.component.ts: OK')
        else:
            print('informes.component.ts: no se encontro cierre')
    else:
        print('informes.component.ts: no se encontro marca')
else:
    print('informes.component.ts: no se encontro funcion slug')

print('Proceso completado')
