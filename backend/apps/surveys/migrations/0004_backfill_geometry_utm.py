from django.db import migrations


WORKING_SRID = 32632


def backfill(apps, schema_editor):
    ControlPoint = apps.get_model("surveys", "ControlPoint")
    for cp in ControlPoint.objects.all().iterator():
        if cp.geometry is None:
            continue
        projected = cp.geometry.clone()
        projected.transform(WORKING_SRID)
        ControlPoint.objects.filter(pk=cp.pk).update(geometry_utm=projected)


def unbackfill(apps, schema_editor):
    ControlPoint = apps.get_model("surveys", "ControlPoint")
    ControlPoint.objects.update(geometry_utm=None)


class Migration(migrations.Migration):

    dependencies = [
        ("surveys", "0003_controlpoint_geometry_utm"),
    ]

    operations = [
        migrations.RunPython(backfill, unbackfill),
    ]
