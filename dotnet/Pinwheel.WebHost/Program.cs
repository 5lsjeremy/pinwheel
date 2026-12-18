using Pinwheel.Runtime;
var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls("http://127.0.0.1:5188");
// PINWHEEL_PNET_A2_TRANSPORT_V1
builder.Services.AddCors(options => options.AddPolicy("PinwheelLocalVite", policy =>
    policy.WithOrigins("http://127.0.0.1:5173", "http://127.0.0.1:5174", "http://localhost:5173", "http://localhost:5174")
          .WithMethods("GET")
          .AllowAnyHeader()));
var app = builder.Build();
app.UseCors("PinwheelLocalVite");
app.MapGet("/api/health", () => Results.Ok(new { product = "Pinwheel", host = "Pinwheel.WebHost", status = "running" }));
app.MapGet("/api/dependencies", () => Results.Ok(DependencyProbe.Inspect()));
app.MapGet("/api/transport", () => Results.Ok(new {
    contract = "pinwheel.transport.v1", status = "ready", authority = "Pinwheel.WebHost",
    simulationConnected = false, capabilities = new [] { "health", "dependencies" }
}));
app.Run();