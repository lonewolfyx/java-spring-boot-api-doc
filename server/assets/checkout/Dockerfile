FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /code
COPY pom.xml ./
COPY infra/pom.xml infra/
COPY orders/pom.xml orders/
COPY inventory/pom.xml inventory/
COPY gateway/pom.xml gateway/
COPY infra/src infra/src
COPY orders/src orders/src
COPY inventory/src inventory/src
COPY gateway/src gateway/src
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp clean package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /code/inventory/target/inventory-1.0.0.jar inventory.jar
COPY --from=build /code/orders/target/orders-1.0.0.jar orders.jar
COPY --from=build /code/gateway/target/gateway-1.0.0.jar gateway.jar
ENV JAVA_TOOL_OPTIONS="-Xms48m -Xmx256m -XX:ActiveProcessorCount=2 -XX:MaxDirectMemorySize=96m -XX:+UseSerialGC"
ENTRYPOINT ["java","-jar"]
